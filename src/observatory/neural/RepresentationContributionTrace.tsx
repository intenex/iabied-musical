import {useId,type CSSProperties} from 'react';
import type {ProbeDecomposition,Summary} from './representation-model.ts';

const NAMES=['A','B','C','D','E'];
const COLORS=['#f2b18b','#b9cef5','#c6c0b1','#f1d483','#a3c3ff'];
const number=(value:number,places=3)=>(Math.abs(value)<.5*10**-places?0:value).toFixed(places).replace('-','−');
const vector=(values:number[],places=3)=>`(${values.map(value=>number(value,places)).join(', ')})`;
const clamp=(value:number)=>Math.max(0,Math.min(1,value));

/** Display-only decomposition of Wx, in the same feature order as the actual encoder. */
export function contributionSteps(summary:Summary,input:number[]){
  let total=[0,0];
  return input.flatMap((strength,feature)=>{
    if(strength===0)return [];
    const learned=summary.geometry.vectors[feature];
    const scaled=learned.map(value=>value*strength),from=total;
    total=from.map((value,axis)=>value+scaled[axis]);
    return [{feature,strength,learned,scaled,from,to:total}];
  });
}

/** Arrows preserve actual coordinates; motion reveals addition, never interpolates weights. */
export function RepresentationContributionTrace({summary,probe,label,progress}:{summary:Summary;probe:ProbeDecomposition;label:string;progress:number}){
  const id=useId(),steps=contributionSteps(summary,probe.input),time=progress*(steps.length+2);
  const adding=time<steps.length,step=steps[Math.min(steps.length-1,Math.floor(time))];
  const partial=adding?step.from.map((value,axis)=>value+step.scaled[axis]*clamp(time-Math.floor(time))):probe.hidden;
  const coord=(values:number[])=>[150+values[0]*46,119-values[1]*46];
  const point=coord(partial),outside=steps.some(s=>s.to.some(value=>Math.abs(value)>2.5));
  const marker=coord(partial.map(value=>Math.max(-2.5,Math.min(2.5,value))));
  const ready=time>=steps.length+1;
  const description=adding?`${Math.floor(time)+1} of ${steps.length} · Add ${NAMES[step.feature]} × ${number(step.strength,1)} from the previous arrow’s tip.`:ready?(steps.length?'Add in the numbered order above. Only the stored sum reaches readback.':'No input arrows: readback uses the learned biases. Read them below.'):'The endpoint is the sum. Only these two numbers are stored.';
  return <div className="lr-contribution-scene" data-trace-time={time} data-hidden={JSON.stringify(probe.hidden)} data-contributions={JSON.stringify(steps)}>
    <div className="lr-contribution-equation" aria-label="Active input strengths, added as scaled learned arrows">
      {steps.length?steps.map((s,i)=><span className="lr-contribution-term" data-current={adding&&Math.floor(time)===i} data-pending={time<i} key={s.feature} style={{'--lr-feature':COLORS[s.feature]} as CSSProperties}>{i>0&&<i>+</i>}<small className="lr-contribution-order" aria-label={`Step ${i+1}`}>{i+1}</small><b>{NAMES[s.feature]}</b><span>× {number(s.strength,1)}</span></span>):<span className="lr-zero-encoding">No active signals</span>}<span className="lr-contribution-equals">= <i className="lr-diamond-key"/> two numbers</span>
    </div>
    <figure className="lr-vector-figure lr-contribution-figure"><svg viewBox="0 0 300 247" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>{label}: add the strength-scaled learned arrows tip to tail</title>
      <desc id={`${id}-desc`}>Faint rays are the five learned directions at strength one. Their colors match the A through E controls. Bright arrows are multiplied by the current input strengths and placed tip to tail in the numbered order above. Labels stay outside the graph so they cannot cover short or overlapping arrows. The moving diamond is the running sum. Final stored encoding: {vector(probe.hidden)}. Both models use fixed axes from minus 2.5 to plus 2.5; the circle has radius one. {outside?'Some intermediate coordinates exceed the plot; exact values remain available below.':''}</desc>
      <defs><clipPath id={`${id}-clip`}><rect x="35" y="4" width="230" height="230"/></clipPath>{COLORS.map((color,i)=><marker key={color} id={`${id}-arrow-${i}`} viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4" orient="auto-start-reverse"><path d="M1 1L7 4L1 7Z" fill={color}/></marker>)}</defs>
      <g className="lr-plot-grid"><path d="M35 73H265M35 165H265M104 4V234M196 4V234"/><path className="lr-plot-axes" d="M35 119H265M150 4V234"/><circle cx="150" cy="119" r="46"/><circle cx="150" cy="119" r="92" strokeDasharray="2 5"/></g>
      <g className="lr-axis-text"><text x="36" y="132">−2.5</text><text x="264" y="132" textAnchor="end">+2.5</text><text x="157" y="14">+2.5</text><text x="157" y="232">−2.5</text><text x="199" y="115">1</text></g>
      <g clipPath={`url(#${id}-clip)`}>
        {summary.geometry.vectors.map((v,i)=>{const tip=coord(v);return <g key={i} className="lr-learned-ghost" style={{'--lr-feature':COLORS[i]} as CSSProperties}><line x1="150" y1="119" x2={tip[0]} y2={tip[1]}/><circle cx={tip[0]} cy={tip[1]} r="2"/></g>;})}
        {steps.map((s,i)=>{const fraction=clamp(time-i),from=coord(s.from),to=coord(s.to),tip=coord(s.from.map((value,axis)=>value+s.scaled[axis]*fraction));return <g key={s.feature} style={{'--lr-feature':COLORS[s.feature]} as CSSProperties} data-feature={NAMES[s.feature]} data-fraction={fraction} className="lr-added-vector">
          <line className="lr-contribution-guide" x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]}/>
          {fraction>0&&<><line className="lr-contribution-stroke" x1={from[0]} y1={from[1]} x2={tip[0]} y2={tip[1]} strokeWidth={Math.max(2.5,6-i*.8)} markerEnd={`url(#${id}-arrow-${s.feature})`}/><circle className="lr-addition-joint" cx={from[0]} cy={from[1]} r="3"/></>}
        </g>;})}
        {!adding&&<path className="lr-probe-path" d={`M150 119L${point[0]} ${point[1]}`}/>}
      </g>
      <circle className="lr-origin" cx="150" cy="119" r="2.7"/><path className="lr-probe-diamond" d={`M${marker[0]} ${marker[1]-5}l5 5-5 5-5-5Z`}/>
      <text className="lr-axis-title" x="150" y="246" textAnchor="middle">Coordinate 1 → · Coordinate 2 ↑</text>
    </svg><figcaption><span><i className="lr-diamond-key"/>{adding?'Running sum':'Stored sum'}</span><output>{vector(partial,2)}</output></figcaption></figure>
    <p className="lr-trace-explanation">{description}</p>
    <div className="lr-readback-handoff" data-ready={ready}><span aria-hidden="true">↓</span><span>Two numbers → learned readback → five outputs</span><span aria-hidden="true">↓</span></div>
    {outside&&<p className="lr-offscale">An arrow exceeds the fixed plot. Exact coordinates below.</p>}
    <details className="lr-trace-exact"><summary>Exact addition &amp; readback</summary><div>
      <p>Each input strength multiplies its learned arrow. Add the resulting vectors; readback uses only their sum.</p>
      {steps.map(s=><p className="lr-exact-vector" key={s.feature}><b style={{color:COLORS[s.feature]}}>{NAMES[s.feature]} × {number(s.strength,1)}</b><span>{vector(s.learned)} × {number(s.strength,1)}<br/>= {vector(s.scaled)}<br/>running sum {vector(s.to)}</span></p>)}
      {!steps.length&&<p>All strengths are zero, so the vector sum is (0, 0). The output can still include the learned biases.</p>}
      <p className="lr-exact-total">Stored sum h = {vector(probe.hidden,6)}</p>
      <p>Each learned arrow reads from that same h: dot(arrow, h) + bias. Replace negative results with zero (ReLU).</p>
      {probe.rows.map((row,i)=><p className="lr-exact-vector" key={i}><b>{NAMES[i]}</b><span>{number(summary.geometry.vectors[i][0]*probe.hidden[0]+summary.geometry.vectors[i][1]*probe.hidden[1])} + ({number(row.bias)})<br/>= {number(row.pre)} → ReLU → {number(row.output)}</span></p>)}
      <p>Full precision is used in the model. These displayed numbers are rounded.</p>
    </div></details>
  </div>;
}
