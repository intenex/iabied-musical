import {lazy,Suspense,useState} from 'react';
import './attention-text.css';

const AttentionTextLab=lazy(()=>import('./AttentionTextLab.tsx').then(module=>({default:module.AttentionTextLab})));

/** Loaded by choice; closing pauses work while preserving the learned weights. */
export function AttentionTextBridge(){
  const [opened,setOpened]=useState(false),[visited,setVisited]=useState(false);
  return <details id="word-investigation" className="at-bridge" open={opened} onToggle={event=>{const open=event.currentTarget.open;setOpened(open);if(open)setVisited(true);}}>
    <summary onClick={event=>{event.preventDefault();const open=!opened;setOpened(open);if(open)setVisited(true);}}><span><small>One model · four steps · optional</small><strong>Train a word model. Investigate its answer.</strong><em>Teach it, freeze a copy, find a piece, then test what changes.</em></span><b aria-hidden="true">+</b></summary>
    {visited&&<Suspense fallback={<p className="at-loading" role="status">Opening the local sentence experiment…</p>}><AttentionTextLab active={opened} guided/></Suspense>}
  </details>;
}
