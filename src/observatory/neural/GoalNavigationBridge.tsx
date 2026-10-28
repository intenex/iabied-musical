import {lazy, Suspense, useState} from 'react';
import './goal-navigation-bridge.css';

const GoalNavigationDemo = lazy(() => import('./GoalNavigationDemo.tsx').then(module => ({default: module.GoalNavigationDemo})));

/** The optional experiment loads on request and pauses when its disclosure closes. */
export function GoalNavigationBridge() {
  const [active, setActive] = useState(false);
  const [visited, setVisited] = useState(false);
  return <details className="gn-bridge" onToggle={event => {
    const opened = event.currentTarget.open;
    setActive(opened);
    if (opened) setVisited(true);
  }}>
    <summary>
      <span className="gn-bridge-copy"><small>Take the next step</small><strong>What if the reward is right?</strong><span>Train a navigator. Move its guiding light. See what it actually learned to follow.</span></span>
      <span className="gn-bridge-open" aria-hidden="true">↗</span>
    </summary>
    {visited && <Suspense fallback={<p className="gn-bridge-loading" role="status">Opening the navigation lab…</p>}><GoalNavigationDemo active={active}/></Suspense>}
  </details>;
}
