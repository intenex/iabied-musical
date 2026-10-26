import {lazy,Suspense,useState} from 'react';
import {useWorkshopCloserActive} from '../WorkshopFollowThrough.tsx';
import './sequence-bridge.css';

const SequenceLab=lazy(()=>import('./SequenceLab.tsx').then(module=>({default:module.SequenceLab})));

/** Load only when requested; keep a learned run across disclosure changes. */
export function SequenceBridge(){
  const visible=useWorkshopCloserActive();
  const [opened,setOpened]=useState(false),[visited,setVisited]=useState(false);
  return <details className="sq-bridge" open={opened} onToggle={event=>{const open=event.currentTarget.open;setOpened(open);if(open)setVisited(true);}}>
    <summary onClick={event=>{event.preventDefault();const open=!opened;setOpened(open);if(open)setVisited(true);}}><span><small>TAKE THE NEXT STEP</small><strong>Can the routes learn themselves?</strong><em>Teach a tiny two-layer attention model. Then interrupt what it learned.</em></span><b aria-hidden="true">+</b></summary>
    {visited&&<Suspense fallback={<p className="sq-loading" role="status">Opening the local learning lab…</p>}><SequenceLab active={opened&&visible}/></Suspense>}
  </details>;
}
