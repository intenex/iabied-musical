import {TOKENS,type attention,type transformerTrace} from './model.ts';

type Props={control:'attention'|'mlp'|'query'|'residual';t:ReturnType<typeof transformerTrace>;a:ReturnType<typeof attention>;gain:number;mlp:number;residual:boolean;query:string};
const number=(v:number)=>Math.abs(v)<.0005?'0.000':v.toFixed(3).replace('-','−');
const vector=(v:number[])=>`[${v.map(number).join(', ')}]`;
const compactVector=(v:number[])=>`[${v.map(number).join(',')}]`;
const words=['opens','closes','blue','key'];

/** One live mechanism beside its native controls; the full station remains above. */
export function TransformerLens({control,t,a,gain,mlp,residual,query}:Props){
  const mode=control==='query'?'attention':control,station=mode==='attention'?2:mode==='mlp'?4:3;
  const winner=t.probs.indexOf(Math.max(...t.probs)),original=residual?t.embedding:[0,0];
  const values=mode==='attention'?t.context:mode==='mlp'?t.mlp:t.mixed;
  return <section className={`tf-control-lens tf-lens-${mode}`} data-lens={control} data-lens-station={station} data-control-effect={control} data-values={JSON.stringify(values)} aria-label={`Live station ${String(station).padStart(2,'0')} computation`}>
    <header><span>LIVE AT STATION {String(station).padStart(2,'0')}</span><strong>{mode==='attention'?'Attention writes':mode==='mlp'?'MLP writes':'Add to the stream'}</strong></header>
    {mode==='attention'?<>
      <div className="tf-lens-routes" role="group" aria-label={`${query} query: six token shares, totaling 100 percent`}>{TOKENS.map((token,i)=><div key={i} data-lens-source={i} data-weight={a.weights[i]}><span>{token}</span><i aria-hidden="true"><b style={{height:`${a.weights[i]*100}%`}}/></i><output>{(a.weights[i]*100).toFixed(1)}%</output></div>)}</div>
      <svg className="tf-lens-wires" viewBox="0 0 600 20" preserveAspectRatio="none" aria-hidden="true">{a.weights.map((weight,i)=><path key={i} d={`M${50+i*100} 0 Q${50+i*100} 18 300 18`} strokeWidth={weight*18}/>)}</svg>
      <div className="tf-lens-equation"><span>Σ share × value<output data-lens-vector="mixture" data-values={JSON.stringify(a.output)}>{compactVector(a.output)}</output></span><b>× {gain.toFixed(2)}</b><span>write<output data-lens-vector="write" data-values={JSON.stringify(t.context)}>{compactVector(t.context)}</output></span></div>
      <p>Query {query==='object'?'[4, 0]':'[0, 4]'} sets the shares. Gain scales the mixture.</p>
    </>:mode==='mlp'?<>
      <div className="tf-lens-input">Incoming stream <output data-lens-vector="incoming" data-values={JSON.stringify(t.mixed)}>{vector(t.mixed)}</output></div>
      <div className="tf-lens-neurons">{t.hidden.map((v,i)=><div key={i} data-lens-neuron={i} data-value={v}><span>h{i?'₂':'₁'} · ReLU</span><small>max(0, {number(i?t.mixed[1]-.5*t.mixed[0]:t.mixed[0]-.3*t.mixed[1])})</small><output>{number(v)}</output></div>)}</div>
      <div className="tf-lens-mlp-write"><span>Weighted hidden × {mlp.toFixed(2)} → write</span><output data-lens-vector="write" data-values={JSON.stringify(t.mlp)}>{vector(t.mlp)}</output></div>
      <p>ReLU zeros negatives. The weighted write joins the stream at 05.</p>
    </>:<>
      <div className="tf-lens-addition"><span className={residual?'tf-lens-path':'tf-lens-path tf-lens-path-removed'} data-present={residual}>Original path<output data-lens-vector="original" data-values={JSON.stringify(original)}>{vector(original)}</output></span><b>+</b><span>Attention write<output data-lens-vector="write" data-values={JSON.stringify(t.context)}>{vector(t.context)}</output></span><b>=</b><span>Stream into MLP<output data-lens-vector="mixed" data-values={JSON.stringify(t.mixed)}>{vector(t.mixed)}</output></span></div>
      <p>{residual?'The amber path adds the original coordinates.':'Original path removed: the addition receives [0, 0].'}</p>
    </>}
    <footer><span>Through 06 → <b>{words[winner]}</b></span><output data-lens-probability={t.probs[winner]}>{(t.probs[winner]*100).toFixed(1)}%</output></footer>
  </section>;
}
