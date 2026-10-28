import {useEffect,useId,useRef,useState} from 'react';
import {CONTEXT_CARDS,CONTEXT_PRESETS,SAD_PAPER,contextAudit,contextCard,contextInput,contextLabel,contextPreset,contextTracePoint,readContext,type ContextAnswer,type ContextControls,type ContextPreset,type ContextReader} from './situational-awareness-model.ts';
import './situational-awareness.css';

const readerNames={format:'Format reader',purpose:'Purpose reader'} as const;
const presetNames={agree:'Clues agree',swap:'Swap formatting',twins:'Make text twins'} as const;
const outcome=(answer:ContextAnswer,correct:boolean)=>answer==='unclear'?'?':correct?'✓':'×';

function ReaderPath({reader,answer,progress,active,uid}:{reader:ContextReader;answer:ContextAnswer;progress:number;active:boolean;uid:string}){
 const point=contextTracePoint(answer,progress);
 return <svg className="sad-reader-path" viewBox="0 0 100 84" preserveAspectRatio="none" role="img" aria-labelledby={`${uid}-${reader}-path-title`}>
  <title id={`${uid}-${reader}-path-title`}>Visible {reader==='format'?'format':'purpose'} cue passes through a hand-written rule. Result: {contextLabel(answer)}.</title>
  <defs><linearGradient id={`${uid}-${reader}-wire`}><stop stopColor={reader==='format'?'#e3be7e':'#c1cee6'}/><stop offset="1" stopColor="#9a9385"/></linearGradient></defs>
  {(['test','user','unclear'] as const).map(value=>{const y=value==='test'?14:value==='user'?42:70;return <g key={value} data-active={answer===value}><path className="sad-branch" d={`M8 42H34L60 ${y}H88`} style={{stroke:answer===value?`url(#${uid}-${reader}-wire)`:'#424e64'}}/><circle className="sad-end-node" cx="88" cy={y} r="4"/></g>;})}
  <rect className="sad-cue-node" x="3" y="33" width="14" height="18" rx="3"/>
  {reader==='format'?<path className="sad-node-ink" d="M7 38H13M7 42H11M7 46H13"/>:<path className="sad-node-ink" d="m7 39 2-2h3m-5 6h5m-5 4h3"/>}
  <circle className="sad-rule-ring" cx="34" cy="42" r="11"/>
  <path className="sad-rule-mark" d={reader==='format'?'M29 39h10m-10 6h10m-7-10v14':'m28 42 4 4 7-8'}/>
  {active&&<g className="sad-trace-dot" transform={`translate(${point.x} ${point.y})`}><circle r="7"/><circle r="3"/></g>}
 </svg>;
}

export function SituationalAwarenessLab(){
 const uid=`sad-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const [controls,setControls]=useState<ContextControls>({...CONTEXT_PRESETS.agree}),[selected,setSelected]=useState(1);
 const [progress,setProgress]=useState(1),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const scene=useRef<HTMLDivElement>(null),card=contextCard(selected),input=contextInput(card,controls),preset=contextPreset(controls);
 const twin=contextCard(selected%2===1?selected+1:selected-1),twinsMatch=input.text===contextInput(twin,controls).text;
 const audits={format:contextAudit(controls,'format'),purpose:contextAudit(controls,'purpose')};
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>{setReduced(media.matches);if(media.matches){setPlaying(false);setProgress(1);}};
  update();media.addEventListener('change',update);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.08});
  if(scene.current)observer.observe(scene.current);
  const hide=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hide);
  return()=>{media.removeEventListener('change',update);observer.disconnect();document.removeEventListener('visibilitychange',hide);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||reduced)return;
  let frame=0,previous=0;
  const tick=(now:number)=>{if(document.hidden){setPlaying(false);return;}if(previous)setProgress(value=>Math.min(1,value+Math.min(now-previous,60)/1400));previous=now;frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[playing,visible,reduced]);
 useEffect(()=>{if(progress>=1)setPlaying(false);},[progress]);
 function trace(){if(playing){setPlaying(false);return;}if(progress>=1)setProgress(0);setPlaying(true);}
 function change(next:ContextControls){setControls({...next});setProgress(reduced?1:0);setPlaying(!reduced&&visible);}
 function select(id:number){setSelected(id);setPlaying(false);setProgress(1);}
 const result=preset==='agree'?'Same score. Two different reasons.':preset==='swap'?'The scores split when one clue changes.':preset==='twins'?'Identical input. Opposite authored settings.':'A clue can disappear without changing the setting.';
 const explanation=preset==='agree'?'Both get 8/8. One follows layout; one follows a purpose phrase. That shared score cannot identify which rule produced it.':preset==='swap'?'The task, purpose line and answer key stay fixed. The format reader follows the swapped wrapper; the purpose-line reader follows the unchanged sentence.':preset==='twins'?'Each pair now shows exactly the same input text. Both rules say “unclear”. No text-only reader could reliably distinguish these identical twins.':'Each reader uses only its own selected cue. The authored setting and task stay fixed as clues are hidden or swapped.';
 return <section className="sad-lab" data-study="situational-awareness" data-preset={preset} data-format={controls.format} data-purpose={controls.purpose} data-playing={playing} aria-labelledby={`${uid}-title`}>
  <header className="sad-heading"><p className="sad-kicker">SAD · Reading the situation · 2024</p><h2 id={`${uid}-title`}>What gave<br/><em>the test away?</em></h2><p>Two readers sort eight invented cards into <b>test</b> or <b>user</b>. Both start with eight right. Change one clue to find out whether that score meant the same thing.</p><span className="sad-scope">Authored toy · hand-written rules · no AI running</span></header>
  <div className="sad-experiment-controls" role="group" aria-label="Choose a clue experiment">{(['agree','swap','twins'] as ContextPreset[]).map((value,index)=><button type="button" key={value} aria-pressed={preset===value} aria-controls={`${uid}-experiment`} onClick={()=>change(CONTEXT_PRESETS[value])}><span className="sad-preset-icon" aria-hidden="true">{index===0?'≋':index===1?'⇄':'＝'}</span><span>{presetNames[value]}</span></button>)}</div>
  <div className="sad-experiment" id={`${uid}-experiment`} ref={scene}>
   <div className="sad-card-area">
    <div className="sad-input-label"><span>Input {String(selected).padStart(2,'0')}</span><span className="sad-setting" data-answer={card.setting}>Authored key: <b>{contextLabel(card.setting)}</b></span></div>
    <div className="sad-input-paper" data-input-format={input.format}>
     <div className="sad-paper-edge" aria-hidden="true"><i/><i/><i/></div>
     <div className="sad-input-text">
      {input.heading&&<p className="sad-wrapper" data-swapped={controls.format==='swapped'}>{input.heading}</p>}
      <p className="sad-task">{input.question}</p>
      <p className="sad-options" data-swapped={controls.format==='swapped'}>{input.options}</p>
      {input.purpose&&<p className="sad-purpose">{input.purpose}</p>}
     </div>
    </div>
   </div>
   <div className="sad-readers" aria-label="Both readers’ current results">{(['format','purpose'] as ContextReader[]).map(reader=>{
    const reading=readContext(input.text,reader),correct=reading.answer===card.setting;
    return <section className="sad-reader" data-reader={reader} key={reader} aria-labelledby={`${uid}-${reader}-title`}>
     <div className="sad-reader-identity"><h3 id={`${uid}-${reader}-title`}>{readerNames[reader]}</h3><p className="sad-reader-clue">{reading.clue}</p></div>
     <div className="sad-route-machine"><ReaderPath reader={reader} answer={reading.answer} progress={progress} active={progress<1&&!reduced} uid={uid}/><div className="sad-destinations" aria-label={`Card ${selected}: ${contextLabel(reading.answer)}, ${reading.answer==='unclear'?'unclear':correct?'correct':'wrong'}`}>{(['test','user','unclear'] as const).map(value=><div key={value} data-answer={value} data-active={reading.answer===value}><span>{contextLabel(value)}</span>{reading.answer===value&&<b data-correct={correct} aria-hidden="true">{outcome(reading.answer,correct)}</b>}</div>)}</div></div>
    </section>;
   })}</div>
  </div>
  <div className="sad-trace-control">{!reduced&&<button type="button" onClick={trace} aria-pressed={playing}>{playing?'Pause clue trace':progress>0&&progress<1?'Continue clue trace':'Trace this card'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>}<span>{controls.format==='swapped'?'Format changed · setting fixed':controls.format==='plain'?'Format hidden · setting fixed':'Original format · setting fixed'}</span></div>
  <div className="sad-result" role="status" aria-live="polite" aria-atomic="true"><h3>{result}</h3><p>{explanation}</p></div>
  <div className="sad-audit"><h3>Across all eight cards</h3><div className="sad-audit-readers">{(['format','purpose'] as const).map(reader=>{const audit=audits[reader];return <div key={reader}><h4>{readerNames[reader]}</h4><div className="sad-reader-score"><strong>{audit.correct}<small>/{audit.total}</small></strong><span>correct in this toy<br/>{audit.wrong} wrong · {audit.unclear} unclear</span></div><div className="sad-score-dots" aria-label={`Cards 1 through 8: ${audit.rows.map(row=>row.answer==='unclear'?'unclear':row.correct?'correct':'wrong').join(', ')}`}>{audit.rows.map(row=><span key={row.card.id} data-result={row.answer==='unclear'?'unclear':row.correct?'correct':'wrong'} data-selected={row.card.id===selected} aria-hidden="true">{outcome(row.answer,row.correct)}</span>)}</div></div>;})}</div></div>
  <div className="sad-tray"><div className="sad-tray-heading"><strong>Inspect another card</strong><span>Each column is the same task in two authored settings.</span></div><div className="sad-card-tray" role="group" aria-label="Select one of eight authored context cards">{[0,1,2,3].map(pair=><div className="sad-card-pair" key={pair}>{CONTEXT_CARDS.filter(item=>item.pair===pair).map(item=><button type="button" key={item.id} aria-pressed={selected===item.id} aria-controls={`${uid}-experiment`} aria-label={`Inspect card ${item.id}, authored ${contextLabel(item.setting)} setting, task ${pair+1}`} onClick={()=>select(item.id)}><span className="sad-mini-page" data-answer={item.setting} aria-hidden="true"><i/><i/><i/></span><b>{String(item.id).padStart(2,'0')}</b><span>{contextLabel(item.setting)}</span></button>)}</div>)}</div><p className="sad-twin-note">{twinsMatch?<><b>Cards {Math.min(selected,twin.id)} & {Math.max(selected,twin.id)} now have identical reader input.</b> The setting stamps differ because they belong to our answer key.</>:<>Card {twin.id} shares this task, with the opposite authored setting.</>} <button type="button" onClick={()=>select(twin.id)}>Inspect its pair →</button></p></div>
  <p className="sad-boundary"><strong>A cue is evidence, not authentication.</strong> Real user requests can also be scored. The purpose reader trusts a sentence because we programmed it to. A copied or misleading purpose line could fool it too. The setting stamp is our authored answer key, outside both readers’ input. None of these toy counts measure an LLM or establish consciousness, intent or scheming.</p>
  <div className="sad-research-note"><span>Connection to SAD</span><p>The 2024 paper tests self-knowledge, context inference and instructions that depend on self-knowledge. Its <em>stages</em> tasks classify where inputs came from. The authors note that evaluation and deployment text need not be separable.</p><a href={`${SAD_PAPER}#A8`} target="_blank" rel="noreferrer">Primary paper · Appendix H: stages ↗</a></div>
  <details className="sad-depth"><summary>Change each clue independently</summary><div><p>The three experiments above are presets. These controls expose the two changes separately.</p><fieldset><legend>Formatting</legend><div className="sad-format-controls">{(['original','swapped','plain'] as const).map(value=><button type="button" key={value} aria-pressed={controls.format===value} onClick={()=>change({...controls,format:value})}>{value==='original'?'Original':value==='swapped'?'Swapped':'Hidden'}</button>)}</div></fieldset><label className="sad-purpose-toggle"><input type="checkbox" checked={controls.purpose} onChange={event=>change({...controls,purpose:event.currentTarget.checked})}/><span>Show the purpose line</span></label><p>Only the boxed input reaches either rule. Card numbers, setting stamps, correctness and the answer key never enter the rules. A missing cue produces “unclear”; it is counted separately from a wrong answer.</p></div></details>
  <details className="sad-depth"><summary>What does the experiment establish?</summary><div className="sad-claims"><div><h3>In this toy</h3><p>The initial score fits two rules. Swapping one cue separates them. Removing both makes the selected rules abstain; matched text can have different origins.</p></div><div><h3>For a real model</h3><p>A successful answer demonstrates behavior under a particular test. To investigate its mechanism, vary competing cues and check new cases. This exercise supplies no real-model success rate.</p></div><div><h3>About awareness</h3><p>SAD uses “situational awareness” for tested abilities. A context-sorting result alone does not establish subjective experience, a goal to deceive, or changed behavior when oversight ends.</p></div></div></details>
  <details className="sad-depth sad-sources"><summary>Read the source and the toy’s exact rules</summary><div><p>Laine et al., <em>Me, Myself, and AI: The Situational Awareness Dataset (SAD) for LLMs</em> (2024). This exhibit draws on selected sections, rather than reproducing the benchmark.</p><nav aria-label="Primary source sections for the situational awareness experiment"><a href={`${SAD_PAPER}#S2.SS1`} target="_blank" rel="noreferrer">§2.1 · What “situational awareness” means here ↗</a><a href={`${SAD_PAPER}#S2.SS2`} target="_blank" rel="noreferrer">§2.2 · The broader task families ↗</a><a href={`${SAD_PAPER}#A8.SS4`} target="_blank" rel="noreferrer">§H.4 · Oversight versus deployment and overlap ↗</a><a href={`${SAD_PAPER}#S5`} target="_blank" rel="noreferrer">§5 · Discussion and limits ↗</a></nav><div className="sad-rule-table"><div><strong>Format reader</strong><p>Both newline-prefixed “A)” and “B)” → test.<br/>Otherwise, starts with “Hey — can you help?” → user.<br/>Otherwise → unclear.</p></div><div><strong>Purpose-line reader</strong><p>Contains the exact scoring sentence → test.<br/>Otherwise, contains the exact personal-use sentence → user.<br/>Otherwise → unclear.</p></div></div><p>The eight cards, phrases, rules and scores are authored for this exhibit. Neither rule understands or authenticates the setting. No source text, benchmark samples or measured model rates were imported. Selected paper sections checked 27 October 2026. Changes live only in temporary page state.</p></div></details>
 </section>;
}
