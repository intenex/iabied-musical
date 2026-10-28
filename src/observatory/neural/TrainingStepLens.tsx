import {useId,useMemo,useState} from 'react';
import {color} from './instruments.tsx';
import {forward,metrics,type Network,type Point} from './model.ts';
import {fractionAtRate,rateAtFraction,stepAlongGradient,trainingStepProfile} from './training-step-lens-model.ts';
import './training-step-lens.css';

const number=(value:number)=>value===0?'0':Math.abs(value)<.0001?value.toExponential(2):value.toLocaleString('en-US',{maximumFractionDigits:4});
const rateLabel=(value:number)=>value===0?'0':value<1?value.toFixed(2):number(value);
const lossLabel=(value:number)=>value.toFixed(5);

function PredictionPreview({network,data,label}:{network:Network;data:Point[];label:string}) {
  const cells=useMemo(()=>Array.from({length:24*24},(_,i)=>{const x=i%24,y=Math.floor(i/24);return {x,y,p:forward(network,(x+.5)/12-1,1-(y+.5)/12).p};}),[network]);
  return <svg viewBox="0 0 240 240" role="img" aria-label={`${label}. The dots retain the same given answers; the background is this model’s teal prediction score.`}>
    {cells.map(cell=><rect key={`${cell.x}-${cell.y}`} x={cell.x*10} y={cell.y*10} width="10.1" height="10.1" fill={color(cell.p)}/>)}
    {data.map((dot,index)=><circle key={index} cx={(dot.x+1)*120} cy={(1-dot.y)*120} r="3" fill={dot.label?'#e5eeff':'#4d1f05'} stroke={dot.label?'#2a3345':'#ffdbb2'} strokeWidth="1"/>)}
  </svg>;
}

export function TrainingStepLens({network,data,rate,step,selected}:{network:Network;data:Point[];rate:number;step:number;selected:number}) {
  const id=useId(),profile=useMemo(()=>trainingStepProfile(network,data,rate),[network,data,rate]);
  const [trial,setTrial]=useState({network,data,sourceRate:rate,rate});
  // A new source model or dataset starts a new preview. Never carry an old
  // experiment's chosen rate into a graph labeled as the current model.
  const trialRate=trial.network===network&&trial.data===data&&trial.sourceRate===rate?trial.rate:rate;
  const choose=(value:number)=>setTrial({network,data,sourceRate:rate,rate:value});
  const preview=useMemo(()=>stepAlongGradient(network,profile.direction,trialRate),[network,profile.direction,trialRate]);
  const after=useMemo(()=>metrics(preview,data),[preview,data]);
  const difference=after.loss-profile.baseline,moved=trialRate*Math.sqrt(profile.squaredNorm),piece=Math.min(selected,network.w.length-1);
  const lowest=Math.min(profile.baseline,after.loss,...profile.samples.map(sample=>sample.loss)),highest=Math.max(profile.baseline,after.loss,...profile.samples.map(sample=>sample.loss));
  const padding=Math.max((highest-lowest)*.13,.002),minLoss=Math.max(0,lowest-padding),maxLoss=highest+padding;
  const x=(value:number)=>fractionAtRate(value,profile.maxRate)*1000,y=(value:number)=>220-(value-minLoss)/(maxLoss-minLoss)*220;
  const line=profile.samples.map((sample,index)=>`${index?'L':'M'}${x(sample.rate)} ${y(sample.loss)}`).join(' ');
  const ticks=[0,.25,.5,.75,1].map(fraction=>({fraction,rate:rateAtFraction(fraction,profile.maxRate)}));
  const same=Math.abs(difference)<1e-10;
  return <section className="nt-step-lens" aria-labelledby={`${id}-title`} data-source-step={step} data-rate={trialRate} data-before-loss={profile.baseline} data-preview-loss={after.loss} data-gradient-norm-squared={profile.squaredNorm} data-max-rate={profile.maxRate}>
    <header><p className="nw-eyebrow">Current network · update {step} · preview only</p><h3 id={`${id}-title`}>How far should a downhill step go?</h3><p>Slide the step size. Every point on this curve tries <strong>one move from these same weights</strong>, in the direction calculated from all {data.length} training dots.</p></header>
    <div className="nt-step-choice" role="group" aria-label="Choose a trial learning rate"><button aria-pressed={Math.abs(trialRate-rate)<1e-10} onClick={()=>choose(rate)}>Current step · {rateLabel(rate)}</button><button aria-pressed={Math.abs(trialRate-(profile.higher?.rate??profile.maxRate))<1e-10} onClick={()=>choose(profile.higher?.rate??profile.maxRate)}>Try a longer step →</button><button aria-pressed={trialRate===0} onClick={()=>choose(0)}>No move · 0</button></div>
    <div className="nt-step-curve" role="group" aria-label={`Measured training loss along one fixed gradient direction. Step size uses a log of one plus rate scale, from zero to ${profile.maxRate}.`}>
      <div className="nt-step-y-name">Mean training loss <span>↓ lower</span></div>
      <div className="nt-step-chart">
        <div className="nt-step-y-ticks" aria-hidden="true"><span>{number(maxLoss)}</span><span>{number((maxLoss+minLoss)/2)}</span><span>{number(minLoss)}</span></div>
        <div className="nt-step-plot">
          <svg viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden="true"><path className="nt-step-grid" d="M0 0H1000M0 110H1000M0 220H1000"/><path className="nt-step-baseline" d={`M0 ${y(profile.baseline)}H1000`}/><path className="nt-step-line" d={line}/><path className="nt-step-trial-line" d={`M${x(trialRate)} 0V220`}/></svg>
          <span className="nt-step-origin" style={{top:`${y(profile.baseline)/2.2}%`}} aria-hidden="true"/>
          <span className="nt-step-marker" data-raised={difference>1e-10} style={{left:`${x(trialRate)/10}%`,top:`${y(after.loss)/2.2}%`}} aria-hidden="true"/>
          <div className="nt-step-x-ticks" aria-hidden="true">{ticks.map(tick=><span key={tick.fraction} style={{left:`${tick.fraction*100}%`}}>{rateLabel(tick.rate)}</span>)}</div>
        </div>
      </div>
      <p className="nt-step-axis">Step size · learning rate <span>log(1 + rate) scale</span></p>
      <p className="nt-step-key"><span><i/>Measured alternatives</span><span><i/>Loss before any move</span></p>
    </div>
    <label className="nt-step-slider" htmlFor={`${id}-rate`}><span>Preview step size <output htmlFor={`${id}-rate`}>{rateLabel(trialRate)}</output></span><input id={`${id}-rate`} type="range" min="0" max="1000" step="1" value={fractionAtRate(trialRate,profile.maxRate)*1000} aria-label="Preview step size" aria-valuetext={`Learning rate ${rateLabel(trialRate)}; preview training loss ${lossLabel(after.loss)}`} onChange={event=>choose(rateAtFraction(Number(event.target.value)/1000,profile.maxRate))}/></label>
    <div className="nt-step-result" data-raised={difference>1e-10} role="status" aria-atomic="true"><span>Actual mean training loss</span><strong>{lossLabel(profile.baseline)} <i aria-hidden="true">→</i> {lossLabel(after.loss)}</strong><b>{trialRate===0?'No step. The weights stay here.':same?'No measurable change at this precision.':difference<0?'This step lowers the error.':'This step raises the error.'}</b><p>{trialRate===0?'Zero is the start of the curve, before any adjustment.':profile.squaredNorm<1e-20?'This model has an almost zero gradient, so changing step size has almost no effect.':difference>1e-10?'The direction starts downhill, but this move goes too far along it. A local slope does not promise a better result for a large step.':'A larger move is not always better. Try a longer step and compare the measured error.'}</p></div>
    <div className="nt-step-maps"><figure><figcaption>Current weights</figcaption><PredictionPreview network={network} data={data} label="Before the trial step"/><span>Loss {lossLabel(profile.baseline)}</span></figure><div aria-hidden="true">→</div><figure><figcaption>Preview · rate {rateLabel(trialRate)}</figcaption><PredictionPreview network={preview} data={data} label="After the trial step"/><span>Loss {lossLabel(after.loss)}</span></figure></div>
    <p className="nt-step-scope">The dots keep their given answers. Only the preview’s background changes. No training update has been applied. Training or changing examples starts a new preview from the current model.</p>
    <details className="nt-step-math"><summary>Open the calculation · one direction, many distances</summary><div><p>The gradient is calculated once at the current weights. Each alternative uses <code>θ trial = θ current − rate × g</code>. This is a slice along one direction, not the whole loss landscape or a sequence of training steps.</p><dl><div><dt>Squared gradient length · Σ g²</dt><dd>{number(profile.squaredNorm)}</dd></div><div><dt>Total parameter movement · rate × √Σ g²</dt><dd>{number(moved)}</dd></div><div><dt>Local estimate · loss before − rate × Σ g²</dt><dd>{number(profile.baseline-trialRate*profile.squaredNorm)}</dd></div><div><dt>Loss recomputed through the trial network</dt><dd>{lossLabel(after.loss)}</dd></div><div><dt>Piece {piece+1}’s x weight · old − rate × its gradient</dt><dd>{number(network.w[piece][0])} − {rateLabel(trialRate)} × ({number(profile.direction.w[piece][0])}) = {number(preview.w[piece][0])}</dd></div></dl><p>The local estimate is reliable only near the start. It can even become negative; binary cross-entropy itself cannot. The curve measures {profile.samples.length} alternatives, with a finite preview cap of 8,192. {profile.higher?'A larger loss was found in this measured range.':'No larger-than-starting loss was found in this measured range.'} Its lowest sampled point is not a proof of an optimum, and lower training loss does not establish better held-out performance.</p><a href="https://www.deeplearningbook.org/contents/optimization.html" target="_blank" rel="noreferrer">Deep Learning · §8.2.1, local slope and curvature ↗</a></div></details>
  </section>;
}
