import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { KEYS, TOKENS } from './model.ts';
import { deliveredAttention, manualAttentionTrace } from './manual-attention-model.ts';
import { ManualValueIntervention } from './ManualValueIntervention.tsx';
import './manual-attention.css';

const number = (v: number) => (Math.abs(v) < .0005 ? 0 : v).toFixed(3).replace('-', '−');
const vector = (v: number[]) => `[${v.map(number).join(', ')}]`;
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const colors = ['#a9cbd9', '#c4b1ef', '#8ed8cb', '#edb396', '#c4d99b', '#e3bf75'];
const travel = 1050;

export function ManualAttentionDemo() {
  const id = useId();
  const [receiver, setReceiver] = useState(2), [query, setQuery] = useState([3, 1]), [temperature, setTemperature] = useState(.7), [causal, setCausal] = useState(true), [selected, setSelected] = useState(5);
  const [count, setCount] = useState(6), [progress, setProgress] = useState(0), [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [paths, setPaths] = useState<{ d: string; from: number[]; to: number[] }[]>([]);
  const panel = useRef<HTMLDivElement>(null), root = useRef<HTMLElement>(null), clock = useRef(0);
  const trace = useMemo(() => manualAttentionTrace(query, receiver, temperature, causal), [query, receiver, temperature, causal]);
  const route = trace.routes[selected], delivered = deliveredAttention(trace, count);
  const activeRoute = trace.routes[count];
  function change(action: () => void) { setPlaying(false); setCount(6); setProgress(0); action(); }
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { setReduced(media.matches); if (media.matches) setPlaying(false); };
    const hidden = () => { if (document.hidden) setPlaying(false); };
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) setPlaying(false); }, { threshold: .05 });
    if (panel.current) observer.observe(panel.current);
    const close = () => { if (root.current?.closest('details')?.open === false) setPlaying(false); };
    const details = root.current?.closest('details'); details?.addEventListener('toggle', close);
    media.addEventListener('change', sync); document.addEventListener('visibilitychange', hidden);
    return () => { observer.disconnect(); details?.removeEventListener('toggle', close); media.removeEventListener('change', sync); document.removeEventListener('visibilitychange', hidden); };
  }, []);
  useLayoutEffect(() => {
    if (!panel.current) return;
    const measure = () => {
      const element = panel.current!; const bounds = element.getBoundingClientRect();
      const target = element.querySelector('.ma-receiver')?.getBoundingClientRect();
      if (!bounds.width || !target) return;
      const narrow = matchMedia('(max-width: 620px)').matches;
      const to = narrow ? [target.left + target.width / 2 - bounds.left, target.top - bounds.top] : [target.left - bounds.left, target.top + target.height / 2 - bounds.top];
      setPaths([...element.querySelectorAll('.ma-source')].map(node => {
        const b = node.getBoundingClientRect(), from = [b.right - bounds.left, b.top + b.height / 2 - bounds.top];
        return { from, to, d: narrow ? `M${from[0]} ${from[1]} H${bounds.width - 10} V${to[1] - 12} H${to[0]} V${to[1]}` : `M${from[0]} ${from[1]} C${from[0] + 50} ${from[1]} ${to[0] - 50} ${to[1]} ${to[0]} ${to[1]}` };
      }));
    };
    const resize = new ResizeObserver(measure); resize.observe(panel.current); measure();
    // A disclosure can have zero dimensions until its parent opens.
    const details = root.current?.closest('details'); details?.addEventListener('toggle', measure);
    return () => { resize.disconnect(); details?.removeEventListener('toggle', measure); };
  }, []);
  useEffect(() => {
    if (!playing || reduced || count >= 6) return;
    let frame = 0; clock.current = 0;
    const tick = (now: number) => {
      if (document.hidden) { setPlaying(false); return; }
      if (!clock.current) clock.current = now - progress * travel;
      const next = Math.min(1, (now - clock.current) / travel); setProgress(next);
      if (next >= 1) { setCount(value => value + 1); setSelected(Math.min(5,count+1)); setProgress(0); if (count === 5) setPlaying(false); }
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
  }, [playing, count, reduced]);
  function play() { if (playing) { setPlaying(false); return; } if (count === 6) { setCount(0); setSelected(0); setProgress(0); } panel.current?.scrollIntoView({block:'start',behavior:'instant'}); setPlaying(true); }
  function step() { setPlaying(false); setProgress(0); const next=count===6?0:count+1; setCount(next); setSelected(Math.min(5,next)); panel.current?.scrollIntoView({block:'start',behavior:'instant'}); }
  const path = paths[count];
  // Sample the same cubic/orthogonal route the value travels along, without CSS motion.
  let packet: number[] | undefined;
  if (path) {
    const [x0, y0] = path.from, [x1, y1] = path.to, t = progress;
    if (!matchMedia('(max-width: 620px)').matches) packet = [(1-t)**3*x0+3*(1-t)**2*t*(x0+50)+3*(1-t)*t*t*(x1-50)+t**3*x1,(1-t)**3*y0+3*(1-t)**2*t*y0+3*(1-t)*t*t*y1+t**3*y1];
    else { const right=(panel.current?.clientWidth??0)-10, turn=y1-12, lengths=[right-x0,turn-y0,right-x1,12], distance=t*lengths.reduce((a,b)=>a+b,0); let d=distance;
      packet=d<=lengths[0]?[x0+d,y0]:(d-=lengths[0])<=lengths[1]?[right,y0+d]:(d-=lengths[1])<=lengths[2]?[right-d,turn]:[x1,turn+d-lengths[2]];
    }
  }
  const inTransit = packet && count < 6 && (playing || progress > 0) && activeRoute.allowed;
  return <section className="ma-lab" ref={root} aria-labelledby={`${id}-title`} data-trace={JSON.stringify(trace)} data-count={count} data-playing={playing} data-progress={progress}>
    <header><p className="nw-eyebrow">One assigned attention head · no training</p><h3 id={`${id}-title`}>Can a word read what comes later?</h3><p>Choose a receiving word, then let information through. A causal mask lets it read itself and earlier words, while blocking later ones.</p></header>
    <div className="ma-controls"><label>Receiving word<select aria-label="Receiving word" value={receiver} onChange={event => change(() => setReceiver(Number(event.target.value)))}>{TOKENS.map((token, i) => <option key={i} value={i}>{i+1} · {token}</option>)}</select></label><div role="group" aria-label="Future information"><button aria-pressed={causal} onClick={() => change(() => setCausal(true))}>Block later words</button><button aria-pressed={!causal} onClick={() => change(() => setCausal(false))}>Allow later words</button></div></div>
    <p className="ma-mask-note" role="status">{causal ? `“${TOKENS[receiver]}” can receive ${receiver+1} of 6 values. ${5-receiver} later ${5-receiver===1?'word is':'words are'} blocked.` : `All 6 values can reach “${TOKENS[receiver]}”, including ${5-receiver} later ${5-receiver===1?'word':'words'}.`} The scores and value vectors stay fixed when you switch.</p>
    <div className="ma-panel" ref={panel}>
      <svg className="ma-wires" aria-hidden="true">{paths.map((path,i) => <path key={i} d={path.d} stroke={colors[i]} strokeWidth={trace.routes[i].allowed?1+trace.routes[i].weight*12:1.5} strokeDasharray={trace.routes[i].allowed?undefined:'3 5'} opacity={count===i||selected===i?.95:.2}/>)}{packet&&inTransit&&<g className="ma-value-packet" data-paused={!playing}><g className="ma-packet-label" transform={`translate(${Math.max(42,Math.min((panel.current?.clientWidth??1)-42,packet[0]))},${packet[1]})`}><rect x="-41" y="-13" width="82" height="26" rx="6" fill="#e4eacb"/><text textAnchor="middle" dy="4" fill="#142329">{vector(activeRoute.contribution)}</text></g><g className="ma-packet-marker" transform={`translate(${packet[0]},${packet[1]})`}><circle r="7" fill="#132e36" stroke="#e4eacb" strokeWidth="1.5"/><circle r="3" fill="#e4eacb"/></g></g>}</svg>
      <div className="ma-sources" role="group" aria-label="Inspect a source word">{trace.routes.map((row,i) => <button className="ma-source" key={i} aria-pressed={selected===i} onClick={() => setSelected(i)} data-allowed={row.allowed} data-delivered={count>i} style={{'--ma-color':colors[i]} as CSSProperties}><span><small>{i+1}</small><strong>{TOKENS[i]}</strong></span><span className="ma-weight"><output>{row.allowed?pct(row.weight):'Blocked'}</output><i><b style={{width:`${row.weight*100}%`}}/></i></span><span className="ma-source-state">{count>i?'✓':count===i?'→':'·'}</span></button>)}</div>
      <div className="ma-receiver">{inTransit&&<div className="ma-transit-dock"><span>{playing?'In transit':'Paused in transit'} from “{TOKENS[count]}”</span><b>{vector(activeRoute.contribution)}</b><span>Added only when it arrives.</span></div>}<span>Arriving at “{TOKENS[receiver]}”</span><strong>{vector(delivered)}</strong><small>{count} / 6 routes accounted for</small><p>Two invented signals, labeled “object” and “color”. These are assigned numbers, not learned word meanings.</p><div className="ma-coordinates">{delivered.map((value,i)=><div key={i}><span>{i?'Color':'Object'}</span><div><i style={{left:`${50+Math.min(0,value)*45}%`,width:`${Math.abs(value)*45}%`}}/></div><output>{number(value)}</output></div>)}</div><p>Each arriving value is multiplied by its route’s share, then added.</p></div>
    </div>
    <div className="ma-transport"><button disabled={reduced} onClick={play}>{playing?'Pause delivery':count===6?'Replay delivery':'Play delivery'}</button><button onClick={step}>{count===6?'Start step by step':'Deliver next route'}</button><span>{reduced?'Reduced motion · use steps':playing?`Route ${count+1}: ${TOKENS[count]}${activeRoute?.allowed?'':' · blocked, adds zero'}`:count===6?'Complete mixture':'Delivery paused'}</span></div>
    <div className="ma-route-reader" aria-live="polite"><strong>{TOKENS[selected]} → {TOKENS[receiver]}</strong><p>The query compares with this word’s key: score <b>{number(route.score)}</b> → {route.allowed?<><b>{pct(route.weight)}</b> of the allowed shares.</>:<>blocked by the mask → <b>0% share</b>.</>}</p><p>{route.allowed?<><b>{pct(route.weight)}</b> × value <b>{vector(route.value)}</b> = contribution <b>{vector(route.contribution)}</b></>:<>This word comes later. Its value <b>{vector(route.value)}</b> contributes <b>[0.000, 0.000]</b> while the mask is on.</>}</p></div>
    <ManualValueIntervention trace={trace} source={selected} receiver={receiver} contextKey={JSON.stringify([receiver, query, temperature, causal, selected])} onSelect={setSelected} onPause={() => setPlaying(false)} />
    <details className="ma-exact"><summary>Why do the remaining shares grow?</summary><p>Without a mask, later words receive <strong>{pct(trace.removedMass)}</strong> of the total share. Blocking them removes that share, then divides each allowed share by <strong>{(1-trace.removedMass).toPrecision(4)}</strong> so the remaining shares sum to 1. The allowed scores never changed.</p><div className="ma-comparison"><div><span>Source</span><span>All words</span><span>Later blocked</span></div>{trace.routes.map((row,i)=><div key={i}><strong>{i+1} · {TOKENS[i]}</strong><output>{pct(row.before)}</output><output>{pct(row.after)}</output></div>)}</div><p>The removed future contribution was <b>{vector(trace.removedContribution)}</b>. The result is not simply “old mixture minus that vector”: renormalization rescales the allowed contributions.</p><p>All words: <b>{vector(trace.unmasked)}</b><br/>Later blocked: <b>{vector(trace.masked)}</b></p></details>
    <details className="ma-exact"><summary>Change the query or inspect the exact calculation</summary><p>These two coordinates stand for invented object and color signals. They are assigned numbers, not learned English meanings.</p><div className="ma-query-buttons" role="group" aria-label="Query presets">{[{label:'Object direction',q:[4,0]},{label:'Color direction',q:[0,4]},{label:'Equal scores',q:[0,0]}].map(p=><button key={p.label} aria-pressed={query.every((v,i)=>v===p.q[i])} onClick={()=>change(()=>setQuery(p.q))}>{p.label}</button>)}</div>{['Object','Color'].map((label,i)=><label className="ma-range" key={label}>{label} query coordinate <output>{number(query[i])}</output><input type="range" aria-label={`${label} query coordinate`} min="-4" max="4" step=".1" value={query[i]} onChange={event=>change(()=>setQuery(old=>old.map((v,j)=>j===i?Number(event.target.value):v)))}/></label>)}<label className="ma-range">Temperature · spreads the shares <output>{temperature.toFixed(1)}</output><input type="range" aria-label="Attention temperature" min=".1" max="2" step=".1" value={temperature} onChange={event=>change(()=>setTemperature(Number(event.target.value)))}/></label><p>Selected query {vector(query)} · key {vector(KEYS[selected])}<br/>Score = (q₁k₁ + q₂k₂) / √2 = <b>{number(route.score)}</b><br/>Divide scores by temperature {temperature.toFixed(1)}, mask later scores to −∞, then softmax. A masked route has exactly zero weight. Displayed numbers are rounded.</p><p>A large attention share alone does not establish its effect on a final answer. The signed value and later computation matter. This head only produces a two-number mixture.</p><a href="https://arxiv.org/html/1706.03762v7#S3.SS2.1" target="_blank" rel="noreferrer">Vaswani et al. · Scaled dot-product attention, §3.2 ↗</a></details>
  </section>;
}
