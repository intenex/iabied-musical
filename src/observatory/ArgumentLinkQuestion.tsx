import { useId } from 'react';
import { ARGUMENT_CLAIMS } from './content.ts';
import { ARGUMENT_LINK_BRIDGES } from './argument-link-bridges.ts';

type Claim = (typeof ARGUMENT_CLAIMS)[number];

/** Makes the missing inference visible; it does not calculate truth or support strength. */
export function ArgumentLinkQuestion({ from, to, aside, questioned = false, onSelect }: {
  from: Claim; to: Claim; aside: boolean; questioned?: boolean; onSelect: (id: string) => void;
}) {
  const id = useId();
  const testingConnection = questioned && !aside;
  const bridge = ARGUMENT_LINK_BRIDGES[`${from.id}:${to.id}`];
  const others = to.dependsOn.filter(key => key !== from.id).map(key => ARGUMENT_CLAIMS.find(claim => claim.id === key)!).filter(Boolean);
  const number = (claim: Claim) => String(ARGUMENT_CLAIMS.indexOf(claim) + 1).padStart(2, '0');
  // A future unannotated edge keeps the honest existing statements, never invented bridge copy.
  if (!bridge) return <div className="alq-unwritten"><p>{from.summary}</p><span aria-hidden="true">↓</span><p>{to.summary}</p><p>This map connects these claims. A plain-language explanation of this connection has not yet been added.</p></div>;
  return <div className="alq-bridge" data-aside={aside} data-questioned={testingConnection} data-from={from.id} data-to={to.id}>
    <p className="alq-caption">Read the connection <span>· this companion’s interpretation of the book</span></p>
    <div className="alq-span">
      <div className="alq-source">
        <div className="alq-node"><span>{number(from)}</span><i aria-hidden="true"/><b>{aside ? 'Set aside' : testingConnection ? 'Kept for this test' : 'This premise supplies'}</b></div>
        <p>{bridge.supplies}</p>
        <small>{aside ? 'This route of support is disconnected.' : testingConnection ? 'This choice does not establish the claim.' : 'A starting point for the inference.'}</small>
      </div>
      <div className="alq-hinge" aria-labelledby={`${id}-hinge`}>
        <div className="alq-connection" aria-hidden="true"><i/><span>{aside ? '−' : '?'}</span><i/><b>→</b></div>
        <h3 id={`${id}-hinge`}>{aside ? 'The question remains' : testingConnection ? 'Suppose this possibility holds' : 'What this link leaves open'}</h3>
        <p>{testingConnection ? bridge.question : bridge.needs}</p>
        {testingConnection && <small className="alq-test-boundary">A possibility to examine, not a result.</small>}
      </div>
      <div className="alq-target">
        <div className="alq-node"><span>{number(to)}</span><b>The later claim</b></div>
        <p>{to.summary}</p>
        <small>{aside || testingConnection ? 'Still a claim to examine.' : 'Not established by an arrow.'}</small>
      </div>
    </div>
    <div className="alq-reassessment" role="status" aria-atomic="true">
      {aside ? <><span className="alq-state-mark" aria-hidden="true">↳</span><div><strong>What needs another look?</strong><p>{bridge.aside} This does not make the later claim false.</p></div></> : testingConnection ? <><span className="alq-state-mark" aria-hidden="true">?</span><div><strong>You can keep a claim and question the next step.</strong><p>For this thought experiment, the starting claim stays in place. Ask whether the possibility in the gap would challenge the connection. The later claim may have other support; this does not make it false.</p></div></> : <><span className="alq-state-mark" aria-hidden="true">↳</span><div><strong>The open question matters.</strong><p>This premise gives a starting point. The question in the middle still needs evidence and reasoning; answering it may not settle the later claim.</p></div></>}
    </div>
    <details className="alq-counterexample"><summary>{testingConnection ? 'What step is this possibility testing?' : 'Read a possibility that would challenge this connection'}</summary><p>{testingConnection ? bridge.needs : bridge.question}</p><p className="alq-boundary">A question to investigate, not evidence that this possibility holds.</p></details>
    {others.length > 0 ? <details className="alq-others"><summary>What other claims are still connected? <span>{others.length}</span></summary><p>Other links in this map may overlap or depend on this premise. They are not independent proofs.</p><div>{others.map(claim => <button key={claim.id} type="button" onClick={() => onSelect(claim.id)}><span>{number(claim)}</span>{claim.title}<b aria-hidden="true">↗</b></button>)}</div></details> : <p className="alq-no-others">No other supporting claim is linked here. That is a limit of this map, not proof that no other argument exists.</p>}
    <details className="alq-sources"><summary>Read both claims and their sources <span aria-hidden="true">↗</span></summary><div>{[from, to].map(claim => <section key={claim.id} aria-labelledby={`${id}-${claim.id}`}><h4 id={`${id}-${claim.id}`}>Claim {number(claim)} · {claim.title}</h4><p>{claim.claim || claim.summary}</p><p className="alq-source-note">{claim.locators.map(locator => `${locator.chapter}${locator.section ? ` · ${locator.section}` : ''}`).join('; ')}</p>{claim.sources.length ? <ul>{claim.sources.map(source => <li key={`${source.url}-${source.label}`}><a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a></li>)}</ul> : <p>No primary source is linked for this claim.</p>}</section>)}<p className="alq-boundary">The bridge wording above is an editorial explanation. Chapter references locate the book’s reasoning; they do not independently establish it.</p></div></details>
  </div>;
}
