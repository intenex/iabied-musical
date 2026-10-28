import {useId,useMemo,useState,type KeyboardEvent} from 'react';
import {type Network,type Point} from './model.ts';
import {trainingCoordinate,trainingCoordinateExtent} from './training-coordinates-model.ts';
import './training-coordinates.css';

type Props={network:Network;data:Point[];point:[number,number];onPoint:(point:[number,number])=>void;selected:number;onSelect:(piece:number)=>void;step:number;replaying:boolean;playing:boolean;checkpoints:{network:Network;step:number}[];onInspect:()=>void;latestStep:number;onTrainBatch:()=>void;checkpointIndex:number;onCheckpoint:(index:number)=>void};
const number=(value:number)=>value===0?'0':Math.abs(value)<.0001?value.toExponential(2):value.toLocaleString('en-US',{maximumFractionDigits:4});
const signed=(value:number)=>`${value>0?'+':''}${number(value)}`;
const tick=(value:number)=>Math.abs(value)>=1000?value.toExponential(1):number(value);
const orange='#f2bb90',teal='#c1d6fc';

function CoordinatesPanel({network,data,point,onPoint,selected,onSelect,step,replaying,playing,checkpoints,onInspect,latestStep,onTrainBatch,checkpointIndex,onCheckpoint}:Props){
  const id=useId(),piece=network.w.length?Math.max(0,Math.min(selected,network.w.length-1)):-1;
  const [picked,setPicked]=useState<{index:number;x:number;y:number}|null>(null);
  const coordinates=useMemo(()=>data.map(dot=>trainingCoordinate(network,dot,piece)),[network,data,piece]);
  const current=trainingCoordinate(network,{x:point[0],y:point[1]},piece);
  const extent=useMemo(()=>trainingCoordinateExtent(checkpoints.length?checkpoints.map(frame=>frame.network):[network],data,point,piece),[checkpoints,network,data,point,piece]);
  const example=picked&&picked.x===point[0]&&picked.y===point[1]&&data[picked.index]?.x===point[0]&&data[picked.index]?.y===point[1]?picked.index:data.findIndex(dot=>dot.x===point[0]&&dot.y===point[1]);
  const choose=(index:number)=>{if(!data.length)return;onInspect();const next=(index+data.length)%data.length,dot=data[next];setPicked({index:next,x:dot.x,y:dot.y});onPoint([dot.x,dot.y]);};
  function key(event:KeyboardEvent<SVGSVGElement>){
    if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(event.key)){
      event.preventDefault();choose((example<0?0:example)+(['ArrowLeft','ArrowDown'].includes(event.key)?-1:1));
    }
  }
  const lower=52,upper=276,size=upper-lower;
  const x=(value:number,limit:number)=>lower+(value/limit+1)*size/2;
  const y=(value:number,limit:number)=>upper-(value/limit+1)*size/2;
  const originalLimit=Math.max(1,...data.flatMap(dot=>[Math.abs(dot.x),Math.abs(dot.y)]),Math.abs(point[0]),Math.abs(point[1]));
  function plot(inside:boolean){
    const limit=inside?extent:originalLimit,name=inside?'Positions computed by this network':'Original example positions';
    return <svg viewBox="0 0 320 330" role="group" tabIndex={0} aria-labelledby={`${id}-${inside?'inside':'input'}-title ${id}-${inside?'inside':'input'}-desc`} onKeyDown={key} onPointerDown={event=>{
      if(!data.length)return;
      const rect=event.currentTarget.getBoundingClientRect(),px=(event.clientX-rect.left)/rect.width*320,py=(event.clientY-rect.top)/rect.height*330;
      let nearest=0,distance=Infinity;
      data.forEach((dot,index)=>{const cx=x(inside?coordinates[index].thisPiece:dot.x,limit),cy=y(inside?coordinates[index].others:dot.y,limit),next=(px-cx)**2+(py-cy)**2;if(next<distance){distance=next;nearest=index;}});
      choose(nearest);
    }}>
      <title id={`${id}-${inside?'inside':'input'}-title`}>{name}</title><desc id={`${id}-${inside?'inside':'input'}-desc`}>{inside?'Horizontal: this piece’s contribution. Vertical: all other contributions including output bias. The diagonal is where they sum to zero. Above it predicts blue, below it orange.':'Horizontal: input x. Vertical: input y.'} Both axes range from minus {number(limit)} to plus {number(limit)}. Dot color and shape show the given answer: blue circles, orange squares. Click a dot or use arrow keys to select an example in both plots. White ring follows the shared input.</desc>
      <rect x={lower} y={lower} width={size} height={size} className="nt-coordinates-plot-bg"/>
      {inside?<><path d={`M${lower} ${lower}H${upper}V${upper}Z`} fill={teal} opacity=".08"/><path d={`M${lower} ${lower}V${upper}H${upper}Z`} fill={orange} opacity=".08"/></>:null}
      <path d={`M${lower} 164H${upper}M164 ${lower}V${upper}`} className="nt-coordinates-zero"/>
      {inside?<path d={`M${lower} ${lower}L${upper} ${upper}`} className="nt-coordinates-boundary"/>:null}
      {[-1,0,1].map(t=><g key={t} className="nt-coordinates-ticks"><text x={x(t*limit,limit)} y="298" textAnchor="middle">{tick(t*limit)}</text>{t===0?<text x="43" y={y(0,limit)+5} textAnchor="end">0</text>:null}</g>)}
      <text x="164" y="323" textAnchor="middle" className="nt-coordinates-axis">{inside?'This piece →':'Input x →'}</text>
      <text x="52" y="27" className="nt-coordinates-axis">{inside?'All other contributions ↑':'Input y ↑'}</text>
      {data.map((dot,index)=>{
        const px=x(inside?coordinates[index].thisPiece:dot.x,limit),py=y(inside?coordinates[index].others:dot.y,limit);
        return <g key={index} className={inside?'nt-coordinates-moving':''} style={{transform:`translate(${px}px,${py}px)`}} data-example={index} data-selected={example===index}>
          {dot.label?<circle r="4.3" fill={teal}/>:<rect x="-3.8" y="-3.8" width="7.6" height="7.6" fill={orange}/>}
        </g>;
      })}
      <g className={inside?'nt-coordinates-moving nt-coordinates-cursor':'nt-coordinates-cursor'} style={{transform:`translate(${x(inside?current.thisPiece:point[0],limit)}px,${y(inside?current.others:point[1],limit)}px)`}}><circle r="9"/><path d="M-13 0H-6M6 0H13M0-13V-6M0 6V13"/></g>
    </svg>;
  }
  return <section className="nt-coordinates-panel" aria-labelledby={`${id}-title`} data-step={step} data-replaying={replaying} data-piece={piece} data-example={example} data-extent={extent} data-this-piece={current.thisPiece} data-others={current.others} data-logit={current.logit}>
    <header><span>{replaying?'Saved checkpoint':'Current network'} · {step} updates</span><h4 id={`${id}-title`}>Same dots. New positions inside the calculation.</h4><p>Each input produces two amounts: this piece’s push, and everyone else’s push together. Plot those amounts as a new position. The network adds them to choose its answer.</p></header>
    <div className="nt-coordinates-controls"><label>Follow a piece<select aria-label="Coordinate plot piece" value={piece} disabled={piece<0} onChange={event=>{onInspect();onSelect(Number(event.target.value));}}>{piece<0?<option value="-1">No hidden pieces</option>:network.w.map((_,index)=><option key={index} value={index}>Piece {index+1}</option>)}</select></label><label>Follow an example<select aria-label="Coordinate plot example" value={example} onChange={event=>choose(Number(event.target.value))}><option value="-1" disabled>Shared crosshair</option>{data.map((dot,index)=><option key={index} value={index}>Example {index+1} · {dot.label?'blue':'orange'}</option>)}</select></label></div>
    <p className="nt-coordinates-read-line">In Computed contributions, the white line means <strong>the two amounts cancel</strong>: the output is 50% blue. Above it predicts blue; below it predicts orange. The dot’s own color stays its given answer.</p>
    <div className="nt-coordinates-plots"><figure><figcaption>1 · Original input</figcaption>{plot(false)}</figure><span className="nt-coordinates-link" aria-hidden="true">→</span><figure><figcaption>2 · Computed contributions</figcaption>{plot(true)}<div className="nt-coordinates-transport"><button type="button" disabled={playing||latestStep>=1000} onClick={onTrainBatch}>{latestStep>=1000?'1,000-update limit reached':'Train 100 updates'}</button><label htmlFor={`${id}-checkpoint`}>View after <strong>{step} updates</strong></label><input id={`${id}-checkpoint`} type="range" aria-label="Coordinate plot training checkpoint" aria-valuetext={`${step} updates`} min="0" max={Math.max(0,checkpoints.length-1)} step="1" value={checkpointIndex} disabled={playing||checkpoints.length<2} onChange={event=>onCheckpoint(Number(event.target.value))}/><div><button type="button" disabled={playing||checkpoints.length<2} aria-pressed={checkpointIndex===0} onClick={()=>onCheckpoint(0)}>Start</button><button type="button" disabled={playing||checkpoints.length<2} aria-pressed={checkpointIndex===checkpoints.length-1} onClick={()=>onCheckpoint(checkpoints.length-1)}>Latest</button></div><small>Training extends the latest model. The slider only reads saved weights.</small></div></figure></div>
    <div className="nt-coordinates-legend"><span><i/> Blue circle = answer 1</span><span><i/> Orange square = answer 0</span><span>⊕ = {example<0?'shared input':`example ${example+1}`} in both plots</span></div>
    <p className="nt-coordinates-scale">Both inside axes: −{tick(extent)} to +{tick(extent)}. The shared scale fits all saved checkpoints and the shared input. Training, moving the shared input or changing pieces can change the range. Positions move briefly between measured results; reduced motion shows each result immediately.</p>
    <div className="nt-coordinates-receipt" aria-live={playing?'off':'polite'} aria-atomic="true"><span>{example<0?'Shared input':`Example ${example+1}`} · x {number(point[0])}, y {number(point[1])}</span><p><strong>{signed(current.thisPiece)}</strong> this piece <b>+</b> <strong>{signed(current.others)}</strong> all others <b>≈</b> <strong>{signed(current.logit)}</strong> total</p><span>Final bend → <strong>{number(current.probability*100)}% blue</strong>{example>=0?` · given answer ${data[example].label?'blue':'orange'}`:''}</span></div>
    <p className="nt-coordinates-next">Train here, then slide between saved updates to watch the computed positions move. The input dots keep their positions and answers. Selecting a dot, piece or checkpoint changes no weights.</p>
    <details className="nt-coordinates-depth"><summary>Why these two coordinates are enough for this output</summary><div><p>The hidden layer produces {network.w.length} signals. This plot groups their <em>weighted output contributions</em> into two amounts. It is not the full hidden representation or two learned concepts.</p><p><code>horizontal = vⱼ × hⱼ<br/>vertical = output bias + Σ(k ≠ j) vₖ × hₖ<br/>total = horizontal + vertical<br/>output = sigmoid(total)</code></p><p>Here the selected signal is {number(current.activation)} and its outgoing weight is {number(current.outgoing)}. Their product is {number(current.thisPiece)}. Bias belongs to the vertical amount. If this piece has zero outgoing weight, its horizontal coordinate is always zero. With no hidden pieces, the output is determined by bias alone. Straight hidden signals can exceed ±1; the axes fit their actual values.</p><p>Every plotted endpoint is recalculated using the displayed model, including during replay. The straight threshold in this grouped view follows from the output’s addition; it does not imply that a straight line separates the original inputs. Overlapping dots can still have different answers. Displayed numbers are rounded.</p><a href="https://www.deeplearningbook.org/contents/mlp.html" target="_blank" rel="noreferrer">Deep Learning · Chapter 6, learned representations and output layers ↗</a></div></details>
  </section>;
}

export function TrainingCoordinates(props:Props){
  const [open,setOpen]=useState(false);
  return <details className="nt-coordinates" onToggle={event=>{if(event.target!==event.currentTarget)return;setOpen(event.currentTarget.open);if(event.currentTarget.open)props.onInspect();}}><summary>Watch the network redraw the dots<small>Original inputs → computed contributions</small></summary>{open?<CoordinatesPanel {...props}/>:null}</details>;
}
