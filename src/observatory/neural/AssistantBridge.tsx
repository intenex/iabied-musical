import {lazy,Suspense,useState} from 'react';
import './assistant-bridge.css';

const AssistantBridgeDemo=lazy(()=>import('./AssistantBridgeDemo.tsx').then(module=>({default:module.AssistantBridgeDemo})));

/** The optional instrument loads on demand and keeps its paused run when closed. */
export function AssistantBridge(){
  const [opened,setOpened]=useState(false),[visited,setVisited]=useState(false);
  return <details className="ab-bridge" open={opened} onToggle={event=>{const open=event.currentTarget.open;setOpened(open);if(open)setVisited(true);}}>
    <summary onClick={event=>{event.preventDefault();const open=!opened;setOpened(open);if(open)setVisited(true);}}><span><small>TAKE THE NEXT STEP</small><strong>How does a prediction become an action?</strong><em>Teach a tiny command model, then let it inspect and act in a small world.</em></span><b aria-hidden="true">+</b></summary>
    {visited&&<Suspense fallback={<p className="ab-loading" role="status">Opening the local command lab…</p>}><AssistantBridgeDemo active={opened}/></Suspense>}
  </details>;
}
