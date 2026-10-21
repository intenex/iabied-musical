import { useState } from 'react';
import './experiments.css';
import { SourcePeek } from './SourcePeek.tsx';
import { DecisionRoom } from './DecisionRoom.tsx';
import { WishMachine } from './WishMachine.tsx';

export interface ExperimentsProps {
  initial?: 'wish' | 'deployment';
  onComplete?: (id: string) => void;
  onNavigate?: (section: string, id?: string) => void;
}
export function Experiments({initial='wish',onComplete,onNavigate}:ExperimentsProps) {
  const [selected,setSelected] = useState(initial);
  const select = (next:'wish'|'deployment')=>{setSelected(next);onNavigate?.(next);};
  return <section className="ob-exp" aria-label="Interactive thought experiments"><div className="ob-exp-tabs" aria-label="Choose an experiment"><button type="button" aria-pressed={selected==='wish'} onClick={()=>select('wish')}><span>01</span> The wish machine <b aria-hidden="true">↗</b></button><button type="button" aria-pressed={selected==='deployment'} onClick={()=>select('deployment')}><span>02</span> The decision room <b aria-hidden="true">↗</b></button></div>{selected==='wish'?<WishMachine onComplete={onComplete}/>:<DecisionRoom onComplete={onComplete}/>}<SourcePeek ids={selected==='wish'?['goal-misgeneralization','reward-hacking-generalization','concrete-problems']:['ai-control','evaluation-awareness','monitoring-monitorability']} title="The research behind the thought experiment" /></section>;
}
export default Experiments;
