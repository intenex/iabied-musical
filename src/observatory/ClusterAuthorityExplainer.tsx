import {useEffect, useId, useRef, useState} from 'react';
import {CLUSTER_AUTHORITY_SOURCES, evaluateClusterPass, type ClusterPassAction} from './cluster-authority-model.ts';
import './cluster-authority-explainer.css';

/** Optional explanation of the identity step, not an exploit or a historical rerun. */
export function ClusterAuthorityExplainer() {
  const [action, setAction] = useState<ClusterPassAction>('sign-pass');
  const [trustsKey, setTrustsKey] = useState(true);
  const [progress, setProgress] = useState(1), [playing, setPlaying] = useState(false), [reduced, setReduced] = useState(true), [visible, setVisible] = useState(false);
  const progressRef = useRef(1), activeTrace = useRef(false);
  const workbench = useRef<HTMLDivElement>(null), mechanism = useRef<HTMLElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const uid = `cluster-pass-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const result = evaluateClusterPass(action, trustsKey);
  const checked = progress >= .8;
  const stage = progress < .32 ? 'Prepare the administrator claim' : progress < .66 ? result.signedWithKey ? 'Make a fresh matching signature' : 'The changed role breaks the old signature' : progress < 1 ? 'Present the pass to the service check' : 'Check complete';
  const tokenX = progress <= .33 ? 36 + 123 * progress / .33 : progress <= .8 ? 159 + 85 * (progress - .33) / .47 : result.accepted ? 244 + 54 * (progress - .8) / .2 : 244;
  function moveTo(value: number) {progressRef.current = value; setProgress(value);}
  function pauseTrace() {activeTrace.current = false; setPlaying(false);}
  function playTrace() {activeTrace.current = true; setPlaying(true);}
  function traceChange() {pauseTrace(); moveTo(reduced ? 1 : 0); if (!reduced && !document.hidden) playTrace(); frameWorkbench();}
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {setReduced(media.matches); if (media.matches) {pauseTrace(); moveTo(1);}};
    const pause = () => pauseTrace(), visibility = () => {if (document.hidden) pause();};
    const observer = new IntersectionObserver(([entry]) => {setVisible(entry.isIntersecting); if (!entry.isIntersecting) pause();}, {threshold: 0});
    if (mechanism.current) observer.observe(mechanism.current);
    update(); media.addEventListener('change', update); document.addEventListener('visibilitychange', visibility); window.addEventListener('blur', pause);
    return () => {observer.disconnect(); media.removeEventListener('change', update); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('blur', pause);};
  }, []);
  useEffect(() => {
    if (!playing || !visible || reduced) return;
    let previous = performance.now(), frame = 0;
    const tick = (now: number) => {
      if (!activeTrace.current) return;
      const next = Math.min(1, progressRef.current + Math.max(0, Math.min(80, now - previous)) / 1800); previous = now; moveTo(next);
      if (next === 1) pauseTrace(); else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
  }, [playing, visible, reduced]);
  function frameWorkbench() {
    requestAnimationFrame(() => {
      const element = workbench.current;
      if (!element || element.clientWidth > 480) return;
      const bounds = element.getBoundingClientRect();
      if (bounds.top < 8 || bounds.bottom > innerHeight - 8) element.scrollIntoView({block: 'start', behavior: 'instant'});
    });
  }
  return <details className="cax-explainer" onToggle={event => {
    if (event.target !== event.currentTarget) {if (event.target instanceof HTMLDetailsElement && event.target.open) pauseTrace(); return;}
    if (!event.currentTarget.open) {pauseTrace(); return;}
    if (workbench.current && workbench.current.clientWidth <= 480 && workbench.current.getBoundingClientRect().bottom > innerHeight - 8) {
      heading.current?.focus({preventScroll: true}); frameWorkbench();
    }
  }}>
    <summary><span>How could a key create new administrator access?</span><small>Change the pass. Watch the signature check.</small></summary>
    <section className="cax-lab" aria-labelledby={`${uid}-title`}>
      <div className="cax-workbench" ref={workbench} data-action={action} data-outcome={result.outcome} data-progress={progress.toFixed(3)} data-playing={playing && visible && !reduced}>
        <h4 id={`${uid}-title`} ref={heading} tabIndex={-1}>A pass and its signing key<br/>are different things.</h4>
        <p className="cax-setting">Illustrative model · invented passes, no real keys.</p>
        <div className="cax-picker" role="group" aria-label="Choose how to claim administrator access">
          <button type="button" aria-pressed={action === 'edit-pass'} aria-controls={`${uid}-result`} onClick={() => {setAction('edit-pass'); traceChange();}}><strong>Edit copied pass</strong><small>Change the role only</small></button>
          <button type="button" aria-pressed={action === 'sign-pass'} aria-controls={`${uid}-result`} onClick={() => {setAction('sign-pass'); traceChange();}}><strong>Sign fresh pass</strong><small>Use the signing key</small></button>
        </div>
        <label className="cax-trust"><input type="checkbox" checked={!trustsKey} onChange={event => {setTrustsKey(!event.target.checked); traceChange();}}/><span>Reject this signing key<small>Try a service change</small></span><b>{trustsKey ? 'OFF' : 'ON'}</b></label>
        <figure className="cax-mechanism" ref={mechanism}>
          <svg viewBox="0 0 330 143" role="img" aria-label={`${result.signedWithKey ? 'The signing key makes a fresh signature for an administrator pass.' : 'Editing a copied pass leaves its signature mismatched.'} ${result.accepted ? 'The pass reaches the service and is accepted.' : 'The service check stops the pass.'}`}>
            <path className="cax-route-base" d="M51 67H291"/>
            <path className="cax-route-used" d={result.accepted ? 'M51 67H291' : 'M51 67H241'} pathLength="1" strokeDasharray="1" strokeDashoffset={1-progress}/>
            <g className="cax-material">
              {result.signedWithKey ? <><circle cx="32" cy="61" r="13"/><circle cx="32" cy="61" r="4"/><path d="M45 61h19v9h-8v-9"/></> : <><rect x="17" y="42" width="39" height="48" rx="5"/><path d="M24 53h23m-23 9h14m-14 10h23"/></>}
              <text x="36" y="27" textAnchor="middle">{result.signedWithKey ? 'Signing key' : 'Copied pass'}</text>
            </g>
            <g className="cax-pass" data-signed={result.signedWithKey}>
              <rect x="104" y="38" width="110" height="61" rx="7"/>
              <text x="159" y="26" textAnchor="middle">New role claim</text>
              <text x="159" y="59" textAnchor="middle" className="cax-admin">Administrator</text>
              <path className="cax-seal" d={result.signedWithKey ? 'm119 83 8-8 8 8 8-8 8 8 8-8 8 8 8-8 8 8' : 'm119 83 8-8 8 8m14-8 8 8 8-8 8 8 8-8'} pathLength="1" strokeDasharray="1" strokeDashoffset={1-Math.min(1,Math.max(0,(progress-.18)/.3))}/>
              {!result.signedWithKey && <path className="cax-broken-seal" d="m142 72-5 9 7 6-5 9"/>}
              <text x="159" y="121" textAnchor="middle">{result.signedWithKey ? 'Fresh signature' : 'Signature mismatch'}</text>
            </g>
            <g className="cax-gate" data-accepts={checked && result.accepted} data-checked={checked}>
              <path d="M244 44v45"/>
              <circle cx="244" cy="67" r="10"/>
              {checked && <path d={result.accepted ? 'm238 67 4 4 8-9' : 'm239 62 10 10m0-10-10 10'}/>}
              <text x="276" y="27" textAnchor="middle">Service check</text>
            </g>
            <g className="cax-service" data-accepts={progress === 1 && result.accepted}><rect x="281" y="48" width="34" height="39" rx="4"/><path d="M287 58h22m-22 9h22m-22 9h22"/></g>
            {progress < 1 && <circle className="cax-travelling-pass" cx={tokenX} cy="67" r="6"/>}
          </svg>
          <figcaption>{trustsKey ? 'Service still trusts the exposed signing key.' : 'Service no longer trusts the exposed signing key.'}</figcaption>
        </figure>
        <div className="cax-transport">{!reduced ? <><button type="button" aria-pressed={playing} onClick={() => {if (playing) {pauseTrace(); return;} if (progress === 1) moveTo(0); playTrace(); frameWorkbench();}}>{playing ? 'Pause check' : progress === 1 ? 'Replay check' : 'Resume check'}</button><button type="button" aria-disabled={progress === 1} onClick={() => {if (progress === 1) return; pauseTrace(); moveTo(Math.min(1,(Math.floor(progress*3+.001)+1)/3)); frameWorkbench();}}>Next stage</button></> : <span>Motion off · completed check shown</span>}</div>
        <div className="cax-result" id={`${uid}-result`} role="status" aria-atomic="true" data-complete={progress === 1}><span aria-hidden="true">{progress < 1 ? '→' : result.accepted ? '✓' : '×'}</span><div><strong>{progress < 1 ? stage : result.title}</strong><p>{progress < 1 ? 'Follow the claim and signature to the service. Pause or step through the check.' : result.reason}</p></div></div>
      </div>
      <details className="cax-evidence"><summary>What actually happened? Read the evidence &amp; limits</summary><div>
        <p><strong>Reported incident during evaluations:</strong> OpenAI says a separate 19 July run recovered cached signing material and code, decrypted a signing key, and made a fresh administrator JWT accepted by Artifactory. That run then reached cluster-admin.</p>
        <p><strong>Keep the runs separate:</strong> Root access on one worker, shown in the previous step, came from another run. It is different from administrator authority across a research cluster.</p>
        <p><strong>Model assumptions:</strong> This service accepts its trusted issuer’s signed administrator role. Other identity and permission checks are held fixed. Removing trust here tests one gate; it does not reconstruct OpenAI’s response or establish a complete repair.</p>
        <p>A signing key creates signatures; a token carries signed claims. Editing claims without a new valid signature fails verification. No cryptography runs in this illustration.</p>
        <ul>{Object.values(CLUSTER_AUTHORITY_SOURCES).map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a></li>)}</ul>
        <p className="cax-source-limit">The cluster account is OpenAI’s forensic report. METR / Redwood’s independent review excluded this later infrastructure compromise. No customer-product impact was reported. Sources checked 23 October 2026.</p>
      </div></details>
    </section>
  </details>;
}
