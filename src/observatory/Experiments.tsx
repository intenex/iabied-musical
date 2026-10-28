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
  // Each is its own exhibit now (its own song, its own place in Backstage's menu), so there is no pair switcher.
  const selected = initial;
  void onNavigate;
  return <section className="ob-exp" aria-label={selected==='wish'?'The wish machine':'The decision room'}>{selected==='wish'?<WishMachine onComplete={onComplete}/>:<DecisionRoom onComplete={onComplete}/>}<SourcePeek ids={selected==='wish'?['goal-misgeneralization','reward-hacking-generalization','concrete-problems']:['ai-control','evaluation-awareness','monitoring-monitorability']} title="The research behind the thought experiment" /></section>;
}
export default Experiments;
