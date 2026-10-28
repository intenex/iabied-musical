import {useEffect,useId,useMemo,useState,type CSSProperties} from 'react';
import {dictionaryActivationExamples} from './dictionary-examples-model.ts';
import {type DictionaryExample,type DictionaryModel} from './dictionary-model.ts';
import './dictionary-examples.css';

const COLORS=['#b5c8eb','#e3b56c','#c2bdb1','#e8a59a','#99b7f0','#c2d28d'];
const fmt=(value:number,places=2)=>(Math.abs(value)<.5*10**-places?0:value).toFixed(places).replace('-','−');
const vec=(values:number[])=>`[${values.map(value=>fmt(value,3)).join(', ')}]`;

/** A finite-set activation browser, using the same live encoder as the reconstruction. */
export function DictionaryExamples({model,examples,selected,onSelect,onInspect,training,updates}:{model:DictionaryModel;examples:DictionaryExample[];selected:number;onSelect:(index:number)=>void;onInspect:(index:number)=>void;training:boolean;updates:number}){
  const id=useId(),[highIndex,setHighIndex]=useState(0),[quietIndex,setQuietIndex]=useState(0),[reveal,setReveal]=useState(false);
  const ranked=useMemo(()=>dictionaryActivationExamples(model,examples,selected),[model,examples,selected]);
  useEffect(()=>{setHighIndex(0);setQuietIndex(0);setReveal(false);},[selected,examples]);
  const extent=Math.max(.5,...examples.flatMap(example=>example.h.map(Math.abs)))*1.12;
  // One shared extent and equal pixels per coordinate preserve the projected geometry.
  const px=(value:number)=>130+value/extent*70,py=(value:number)=>84-value/extent*70;
  const high=ranked.strongest[highIndex],quiet=ranked.quietest[quietIndex];
  const maxSource=Math.max(1.15,...examples.flatMap(example=>example.source));
  function exampleCard(kind:'high'|'quiet'){
    const response=kind==='high'?high:quiet,index=kind==='high'?highIndex:quietIndex,choices=kind==='high'?ranked.strongest:ranked.quietest;
    const example=examples[response.index],name=kind==='high'?'Highest responses':'Quiet comparisons';
    return <article className={`de-example de-${kind}`} data-example={response.index} data-activation={response.activation}>
      <div className="de-card-heading"><h4>{name}</h4><div className="de-pager"><span>{index+1} / {choices.length}</span><button aria-label={`Previous ${kind==='high'?'high-response':'quiet'} example`} onClick={()=>kind==='high'?setHighIndex((index+choices.length-1)%choices.length):setQuietIndex((index+choices.length-1)%choices.length)}>←</button><button aria-label={`Next ${kind==='high'?'high-response':'quiet'} example`} onClick={()=>kind==='high'?setHighIndex((index+1)%choices.length):setQuietIndex((index+1)%choices.length)}>→</button></div></div>
      <svg viewBox="0 0 260 190" className="de-dot" role="img" aria-label={`Input ${response.index+1}, coordinates ${vec(example.h)}. Flat view shows left/right and up/down only; depth is ${fmt(example.h[2],3)}. Block ${selected+1} strength ${fmt(response.activation,4)}.`}>
        <path d="M28 84H232M130 10V164" className="de-axes"/>
        {examples.map((dot,j)=><circle key={j} cx={px(dot.h[0])} cy={py(dot.h[1])} r="1.6" className="de-cloud-dot"/>)}
        <path d={`M130 ${py(example.h[1])}H${px(example.h[0])}V84`} className="de-coordinate-guides"/>
        <g className="de-focus-position" style={{transform:`translate(${px(example.h[0])}px,${py(example.h[1])}px)`}}><circle r="7" className="de-selected-dot"/></g>
        <text x="237" y="182" textAnchor="end">left / right →</text><text x="137" y="11">up / down ↑</text>
      </svg>
      <div className="de-position"><span>Input {response.index+1} · all three numbers</span><code>{vec(example.h)}</code></div>
      <div className="de-depth"><span>Depth</span><div aria-hidden="true"><i/><b style={{left:`${50+Math.max(-1,Math.min(1,example.h[2]/extent))*50}%`}}/></div><output>{fmt(example.h[2])}</output></div>
      <div className="de-strength"><span>Block {selected+1} strength</span><strong>{fmt(response.activation,4)}</strong><div aria-hidden="true"><i style={{width:`${ranked.max?response.activation/ranked.max*100:0}%`}}/></div></div>
      {reveal&&<div className="de-source"><p>Known generator strengths</p>{example.source.map((value,j)=><div key={j}><span>{String.fromCharCode(65+j)}</span><meter min="0" max={maxSource} value={value}/><output>{fmt(value)}</output></div>)}</div>}
      <button className="de-trace" disabled={training} aria-label={`Trace input ${response.index+1} in the rebuild`} onClick={()=>onInspect(response.index)}><span>Trace input {response.index+1}<span className="de-trace-detail"> in the rebuild</span></span><span aria-hidden="true">↑</span></button>
    </article>;
  }
  return <section className="de-examples" style={{'--de-color':COLORS[selected]} as CSSProperties} aria-labelledby={`${id}-title`} data-latent={selected} data-active={ranked.active} data-highest={JSON.stringify(ranked.strongest)} data-quietest={JSON.stringify(ranked.quietest)}>
    <header><p className="dl-kicker">LOOK ACROSS INPUTS</p><h3 id={`${id}-title`}>What makes a learned block light up?</h3><p>Compare where these dots sit. What do the strong responses share that the quiet ones lack?</p></header>
    <div className="de-select" role="group" aria-label="Choose a block to compare across inputs">{model.decoder.map((_,j)=><button key={j} aria-pressed={selected===j} onClick={()=>onSelect(j)} style={{'--de-swatch':COLORS[j]} as CSSProperties}><i aria-hidden="true"/>Block {j+1}</button>)}</div>
    <p className="de-measurement" role="status" aria-live={training?'off':'polite'}>{ranked.active===0?<>Block {selected+1} stays quiet on all {examples.length} held-out dots. There is no active pattern to compare on this set.</>:<>Block {selected+1} responds to <strong>{ranked.active} / {examples.length}</strong> held-out dots with the current weights.</>} {updates===0?'These are the starting weights; train to see what changes.':`${updates.toLocaleString()} training updates.`}</p>
    <figure className="de-shared-comparison"><svg viewBox="0 0 260 190" role="img" aria-label={`Shared flat view of input ${high.index+1}, highest response ${fmt(high.activation,4)}, and input ${quiet.index+1}, quiet response ${fmt(quiet.activation,4)}. Depth is not shown; open the three-number positions below.`}><path d="M28 84H232M130 10V164" className="de-axes"/>{examples.map((dot,j)=><circle key={j} cx={px(dot.h[0])} cy={py(dot.h[1])} r="1.8" className="de-cloud-dot"/>)}<g className="de-focus-position" style={{transform:`translate(${px(examples[high.index].h[0])}px,${py(examples[high.index].h[1])}px)`}}><circle r="7" className="de-selected-dot"/></g><g className="de-focus-position" style={{transform:`translate(${px(examples[quiet.index].h[0])}px,${py(examples[quiet.index].h[1])}px)`}}><path d="M0-9 9 0 0 9-9 0Z" className="de-quiet-mark"/></g><text x="237" y="182" textAnchor="end">left / right →</text><text x="137" y="11">up / down ↑</text></svg><figcaption><span><i/>highest</span><span><b>◇</b>quiet</span><small>Same flat view · depth below</small></figcaption></figure>
    <div className="de-pair">{exampleCard('high')}{exampleCard('quiet')}</div>
    <details className="de-position-details"><summary>Inspect all three numbers &amp; depth</summary>{[high,quiet].map((response,j)=><div key={j}><span>{j?'Quiet':'Highest'} · input {response.index+1}</span><code>{vec(examples[response.index].h)}</code><small>left/right · up/down · depth</small></div>)}</details>
    <div className="de-compare-footer"><button className="de-reveal" aria-expanded={reveal} onClick={()=>setReveal(value=>!value)}>{reveal?'Hide':'Reveal'} the signals that made these dots <span aria-hidden="true">{reveal?'−':'+'}</span></button><p>{training?'Pause training to trace one fixed input.':'Each trace opens the same dot above, with these same learned weights.'}</p></div>
    {reveal&&<p className="de-source-note">A–F are the six known synthetic signals mixed to make each dot. They are supplied for this comparison; the dictionary was trained only on the three mixed numbers. Compare several examples before assigning a signal to a learned block.</p>}
    <details className="de-limit"><summary>How this comparison is measured</summary><p>Both views use the same fixed axes and the same {examples.length} held-out examples. The left card browses the three largest encoder strengths for the selected block; the right browses the three smallest from different, nonblank inputs. Quiet controls still contain a signal: completely empty inputs are excluded. Equal responses are ordered by input number. The strength bars share the selected block’s maximum on this set; changing the block changes that maximum.</p><p>All three coordinates enter the actual encoder calculation. The plots show only left/right and up/down. Depth is the third number; open the position details on a phone. “Responds” means strength above 0.000001. A quiet block on these examples may respond elsewhere.</p><p>Comparing activating examples suggests what a block responds to. It does not establish a complete concept or a causal role in a language model. This experiment uses synthetic dots. <a href="https://transformer-circuits.pub/2024/scaling-monosemanticity/#assessing-tour" target="_blank" rel="noreferrer">See researchers compare text examples in a real feature study ↗</a></p></details>
  </section>;
}
