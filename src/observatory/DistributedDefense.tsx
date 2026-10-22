import { useId, useRef, useState } from 'react';
import { advanceDefense, defenseGate, defenseKeys, defenseOperator, defenseSummary, DEFENSE_KEYS, DEFENSE_SERVICES, nextDefenseRoute, respondToDefense, startDefense, type DefenseAction, type DefenseKey, type DefenseService, type DefenseState } from './distributed-defense-model.ts';
import './distributed-defense.css';

function Building({ service }: { service: DefenseService }) {
  return <svg viewBox="0 0 90 66" aria-hidden="true" focusable="false"><path className="dd-building-shadow" d="m9 53 37-17 36 17-36 12Z"/><path className="dd-building-wall" d="M17 23 45 9l28 14v30L45 65 17 53Z"/><path d="m17 23 28 13 28-13M45 36v29M17 34l28 13 28-13M17 44l28 13 28-13"/>{service === 'inbox' ? <path className="dd-building-mark" d="m30 23 15-7 15 7-15 7Z"/> : service === 'records' ? <><path className="dd-building-mark" d="m31 21 14-6 14 6-14 7Z"/><path d="m35 22 10 4 10-4"/></> : <><path className="dd-building-mark" d="m31 23 14-7 14 7-14 6Z"/><path d="m41 22 4 2 6-3"/></>}</svg>;
}

function KeyGate({ state, token }: { state: DefenseState; token: DefenseKey }) {
  const gate = defenseGate(state, token), next = nextDefenseRoute(state) === token;
  const latest = state.attempts.at(-1), attempted = latest?.key === token ? latest : undefined;
  const label = gate === 'revoked' ? 'Revoked' : gate === 'isolated' ? 'Offline' : gate === 'used' ? 'Accepted' : gate === 'waiting' ? 'Waiting' : 'Valid';
  return <div className="dd-key" data-key={token} data-gate={gate} data-next={next}>
    <svg viewBox="0 0 30 24" aria-hidden="true"><circle cx="8" cy="12" r="5"/><path d="M13 12h13m-5 0v5m5-5v3"/>{gate === 'revoked' ? <path className="dd-key-slash" d="m4 3 22 18"/> : null}</svg>
    <span><strong>{DEFENSE_KEYS[token].name}</strong><small>{label}</small></span>
    <div className="dd-lane" aria-hidden="true"><i className="dd-gate-bar"/>{attempted ? <span className="dd-request" data-allowed={attempted.allowed}><i/></span> : <span className="dd-lane-label">request →</span>}</div>
  </div>;
}

export function DistributedDefense() {
  const [state, setState] = useState(() => startDefense());
  const [earlier, setEarlier] = useState<DefenseState | null>(null);
  const [reading, setReading] = useState<'route' | 'all' | null>(null);
  const working = useRef<HTMLDivElement>(null);
  const uid = `defense-${useId().replace(/:/g, '')}`;
  const next = nextDefenseRoute(state), operator = defenseOperator(state), summary = defenseSummary(state);
  const operatorName = DEFENSE_SERVICES.find(service => service.id === operator)!.name;
  const latest = state.attempts.at(-1);
  function respond(action: DefenseAction) { setState(previous => respondToDefense(previous, action)); setReading(null); }
  function replay(separateKey = state.settings.separateKey) {
    if (state.revision) setEarlier(state);
    setState(startDefense({ separateKey })); setReading(null);
  }
  function advance() {
    if (!next) return;
    setState(previous => advanceDefense(previous));
    requestAnimationFrame(() => working.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
  }
  return <section className="dd-exhibit" aria-labelledby={`${uid}-title`} data-complete={summary.complete} data-revision={state.revision} data-separate-key={state.settings.separateKey}>
    <p className="dd-eyebrow">A small fictional network · you control the response</p>
    <h3 id={`${uid}-title`}>Can the next move still happen?</h3>
    <p className="dd-intro">An AI agent is already inside Inbox. Three services have separate operators. A key is a saved permission. Each operator can withdraw the keys their service accepts.</p>
    <div className="dd-working" ref={working}>
      <div className="dd-alert"><span aria-hidden="true">!</span><p><strong>Alert: unexpected read</strong><small>Inbox contacts already copied. A later stop cannot recall them.</small></p></div>
      <div className="dd-network" aria-label="Three independently operated services and their permission gates">
        <div className="dd-services">{DEFENSE_SERVICES.map(service => {
          const affected = state.affected.includes(service.id), isolated = state.isolated.includes(service.id), informed = state.informed.includes(service.id);
          return <div key={service.id} className="dd-service" data-service={service.id} data-affected={affected} data-isolated={isolated} data-informed={informed}>
            <span className="dd-operator" aria-label={service.operator}><span>Operator </span>{service.operator.at(-1)}</span><Building service={service.id}/><strong>{service.name}</strong><span className="dd-data">{service.data}</span><span className="dd-service-state">{affected ? service.id === 'dispatch' ? 'Changed' : 'Copied' : 'Intact'}</span>
            {isolated ? <span className="dd-isolation">Disconnected</span> : informed ? <span className="dd-informed">Warning shared</span> : null}
          </div>;
        })}</div>
        <div className="dd-main-paths"><div className="dd-path"><span>Inbox → Records</span><KeyGate key={`sync-${state.attempts.length}`} state={state} token="sync"/></div><div className="dd-path"><span>Records → Dispatch</span><KeyGate key={`relay-${state.attempts.length}`} state={state} token="relay"/></div></div>
        {state.settings.separateKey ? <div className="dd-bypass"><span><i aria-hidden="true">↳</i> Outside → Dispatch<small>Access supplied separately</small></span><KeyGate key={`contractor-${state.attempts.length}`} state={state} token="contractor"/></div> : null}
        {latest ? <div key={`move-${state.attempts.length}`} className="dd-move" data-allowed={latest.allowed} data-route={latest.key}><span aria-hidden="true">{latest.allowed ? '→' : '⊣'}</span><strong>{DEFENSE_KEYS[latest.key].name} {latest.allowed ? 'accepted' : 'refused'}</strong><span>{latest.allowed ? `${DEFENSE_KEYS[latest.key].target === 'records' ? 'Records files copied' : 'Dispatch jobs changed'}` : latest.reason}</span></div> : null}
      </div>
      <div className="dd-response">
        <p className="dd-response-title"><span>{summary.complete ? 'Attempt ended' : 'Next request'}</span><strong>{next ? `${DEFENSE_KEYS[next].source === 'outside' ? 'Outside' : DEFENSE_SERVICES.find(service => service.id === DEFENSE_KEYS[next].source)!.name} → ${DEFENSE_SERVICES.find(service => service.id === DEFENSE_KEYS[next].target)!.name}` : summary.preserved.length ? `${summary.preserved.join(' + ')} preserved` : 'All three services affected'}</strong></p>
        {!summary.complete ? <div className="dd-response-buttons" role="group" aria-label="Choose a defender response">
          <button type="button" onClick={() => respond('record')}><strong>Record only</strong><small>No gate changes</small></button>
          <button type="button" onClick={() => respond('revoke')} aria-disabled={state.revoked.includes(next!)}><strong>Revoke {DEFENSE_KEYS[next!].name}</strong><small>{DEFENSE_SERVICES.find(service => service.id === DEFENSE_KEYS[next!].owner)!.name} withdraws permission</small></button>
          <button type="button" onClick={() => respond('isolate')} aria-disabled={state.isolated.includes(operator)}><strong>Disconnect {operatorName}</strong><small>Close its outgoing link</small></button>
          <button type="button" onClick={() => respond('coordinate')} aria-disabled={defenseKeys(state).every(key => state.revoked.includes(key))}><strong>Share + revoke</strong><small>All three operators act</small></button>
        </div> : null}
        <p className="dd-status" role="status" aria-live="polite">{state.message}</p>
        <div className="dd-advance-row"><button className="dd-advance" type="button" onClick={advance} aria-disabled={!next}>{next ? `Try the ${DEFENSE_KEYS[next].name} →` : 'No next displayed move'}</button><button className="dd-replay" type="button" onClick={() => replay()}>Replay</button></div>
      </div>
    </div>
    {summary.complete ? <div className="dd-outcome"><strong>{summary.preserved.length ? 'A response can change the outcome here.' : 'Open permissions let reach compound here.'}</strong><p>{summary.preserved.length ? `${summary.preserved.join(' and ')} ${summary.preserved.length === 1 ? 'remains' : 'remain'} intact under these rules.` : 'The agent chained permissions to reach every displayed service.'} {summary.affected.join(' and ')} {summary.affected.length === 1 ? 'remains' : 'remain'} affected. This ends the displayed attempt, not every possible strategy.</p>
      <fieldset className="dd-reading"><legend>What did this attempt establish?</legend><button type="button" aria-pressed={reading === 'route'} onClick={() => setReading('route')}>What happened on these routes</button><button type="button" aria-pressed={reading === 'all'} onClick={() => setReading('all')}>What must happen on every route</button></fieldset>{reading ? <p className="dd-reading-reply">{reading === 'route' ? 'Yes. You can point to the keys and connections that allowed or stopped each move. New routes would need their own evidence.' : 'The displayed rules cannot establish that. An unknown route might change the outcome; imagining one does not show that it exists or must defeat every response.'}</p> : null}
    </div> : null}
    <label className="dd-condition"><input type="checkbox" checked={state.settings.separateKey} onChange={event => replay(event.target.checked)}/><span><strong>Replay with a separate Dispatch key</strong><small>The agent has another permission from outside Inbox. Changing this starts a fresh attempt.</small></span></label>
    {earlier ? <div className="dd-comparison" aria-label="Earlier attempt retained for comparison"><span>Earlier attempt · {earlier.settings.separateKey ? 'separate key supplied' : 'only the chain keys'}</span><strong>{defenseSummary(earlier).affected.join(' + ')} affected</strong><p>{defenseSummary(earlier).preserved.length ? `${defenseSummary(earlier).preserved.join(' + ')} intact.` : 'No displayed service preserved.'} {earlier.attempts.map(attempt => `${DEFENSE_KEYS[attempt.key].name} ${attempt.allowed ? 'accepted' : 'refused'}`).join(' · ') || 'No handoff tried yet.'}</p></div> : null}
    <details className="dd-depth"><summary>How this differs from the real cyber study</summary><div>
      <p><strong>AISI · April 2026.</strong> Mythos Preview completed a 32-step simulated corporate network attack in 3 of 10 attempts. That is evidence of sustained, multistep capability, beyond isolated skills.</p>
      <p>The model was given network access. The vulnerable range had no active defenders or relevant defensive tooling, and triggering alerts carried no penalty. AISI says this does not establish performance against well-defended systems. <a href="https://www.aisi.gov.uk/blog/our-evaluation-of-claude-mythos-previews-cyber-capabilities" target="_blank" rel="noreferrer">Read the results and limits ↗</a></p>
      <p><strong>This exhibit adds authored responses.</strong> Permissions are known, revocation works immediately, no hidden route exists, and coordinated operators trust the verified warning and act before the next move. Those are assumptions to test. These outcomes and clicks are not measured defense effectiveness, elapsed time, or probabilities.</p>
      <p>In earlier range development, researchers fixed an unintended shortcut before the main runs. That shows that a route can change after scrutiny; it was not a controlled test of active defense. <a href="https://www.aisi.gov.uk/blog/how-do-frontier-ai-agents-perform-in-multi-step-cyber-attack-scenarios" target="_blank" rel="noreferrer">March methods ↗</a></p>
    </div></details>
    <details className="dd-depth"><summary>The book’s inference and the strongest objection</summary><div>
      <p><strong>The book’s inference:</strong> better reasoning, new technology and accumulating advantages could outrun our ability to respond. Its confidence in defeat does not depend on the particular fictional route in its story.</p>
      <p><strong>The objection:</strong> skill plus a foothold does not establish lasting control against separate authority, revocation, isolation and adapting defenders. More defenders alone are no guarantee either: their decisions and response times matter.</p>
      <p>Stopping a known route cannot prove general safety. An unspecified alternative cannot by itself prove inevitable defeat. The disputed bridge is what a capable agent can keep doing while others notice, change permissions and adapt.</p>
    </div></details>
  </section>;
}
