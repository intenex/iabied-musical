import { useId } from 'react';
import { BP_EXAMPLE, BP_PARAMETERS, backpropTrace, gradientFactors, initialBackpropNetwork, type BackpropParameter } from './backprop-model.ts';
import { backpropForwardRoute } from './BackpropFocusModel.ts';
import type { Network } from './model.ts';

const START = initialBackpropNetwork();
const TRACE = backpropTrace(START);
const fixed = (value: number, places = 3) => (Math.abs(value) < .5 * 10 ** -places ? 0 : value).toFixed(places);
const signed = (value: number, places = 4) => `${value > 0 ? '+' : ''}${fixed(value, places)}`;

/** A local view deliberately lives beside its action; the complete model is below. */
export function BackpropTraceFocus({ parameter, phase }: { parameter: BackpropParameter; phase: number }) {
  const selected = BP_PARAMETERS.find(item => item.id === parameter)!;
  const factors = gradientFactors(START, parameter);
  const local = factors.slice(2);
  const localProduct = local.reduce((product, factor) => product * factor.value, 1);
  const gradient = TRACE.gradients[parameter];
  const uid = useId().replace(/:/g, '');
  const sigmoid = Array.from({ length: 61 }, (_, i) => {
    const s = -4 + i * 8 / 60;
    return `${i ? 'L' : 'M'}${16 + i * 128 / 60} ${70 - 52 / (1 + Math.exp(-s))}`;
  }).join(' ');
  const cx = 16 + (TRACE.logit + 4) / 8 * 128;
  const cy = 70 - TRACE.p * 52;
  return <figure className="bp-focus bp-trace-focus" data-focus-phase={phase} aria-label={`Local backward route, stage ${phase + 1}`}>
    <figcaption><span className="bp-focus-kicker">{phase === 0 ? 'Forward: make an answer' : 'Backward: carry a loss slope'}</span><span className="bp-focus-key"><i />{phase === 0 ? 'Values' : 'Effect of a tiny increase'}</span></figcaption>
    <div className={`bp-focus-station bp-mismatch-station${phase === 1 ? ' is-current' : ''}${phase > 0 ? ' is-reached' : ''}`}>
      <div className="bp-station-icon" aria-hidden="true">◎</div>
      <div className="bp-station-copy"><span>Compare with the target</span><div className="bp-target-track" aria-label={`Output ${fixed(TRACE.p)}, target 0.500`}><i style={{ left: `${TRACE.p * 100}%` }} /><b style={{ left: `${BP_EXAMPLE.target * 100}%` }} /><em style={{ left: `${TRACE.p * 100}%`, width: `${(BP_EXAMPLE.target - TRACE.p) * 100}%` }} /></div><div className="bp-target-track-labels"><span>Output <strong>{fixed(TRACE.p)}</strong></span><span>Target <strong>0.500</strong></span></div></div>
      <div className="bp-station-value"><span>{phase === 0 ? 'Loss' : 'Loss slope at p'}</span><strong data-testid="bp-local-mismatch">{phase === 0 ? fixed(TRACE.loss, 4) : signed(TRACE.error)}</strong></div>
    </div>
    <div className={`bp-focus-link${phase >= 2 ? ' is-reached' : ''}`}><span aria-hidden="true">↓</span>{phase < 2 ? 'The output bend is next' : `× output bend’s slope ${fixed(TRACE.outputSlope, 4)}`}</div>
    <div className={`bp-focus-station bp-bend-station${phase === 2 ? ' is-current' : ''}${phase >= 2 ? ' is-reached' : ''}`}>
      <svg className="bp-bend-picture" viewBox="0 0 160 88" role="img" aria-label={`The sigmoid bends output sum ${fixed(TRACE.logit)} into output ${fixed(TRACE.p)}. Its slope here is ${fixed(TRACE.outputSlope, 4)}.`}>
        <defs><linearGradient id={`${uid}-bend`} x1="0" x2="1"><stop stopColor="#7c8aa5" /><stop offset="1" stopColor="#b5c8eb" /></linearGradient></defs>
        <path className="bp-bend-axis" d="M16 17V70H145M80 16V72" /><path className="bp-bend-curve" d={sigmoid} stroke={`url(#${uid}-bend)`} />
        <path className="bp-bend-tangent" d={`M${cx - 22} ${cy + TRACE.outputSlope * 22 * 52 / 16}L${cx + 22} ${cy - TRACE.outputSlope * 22 * 52 / 16}`} /><circle cx={cx} cy={cy} r="4" />
      </svg>
      <div className="bp-station-copy"><span>Pass through the output bend</span><p>Sum <b>{fixed(TRACE.logit)}</b> → output <b>{fixed(TRACE.p)}</b></p></div>
      <div className="bp-station-value"><span>Loss slope at sum</span><strong data-testid="bp-local-score">{phase >= 2 ? signed(TRACE.dScore) : '—'}</strong></div>
    </div>
    <div className={`bp-focus-link${phase >= 3 ? ' is-reached' : ''}`}><span aria-hidden="true">↓</span>{phase < 3 ? `Then follow the branch to ${selected.name}` : `× this branch’s local effect ${signed(localProduct)}`}</div>
    <div className={`bp-focus-station bp-parameter-station${phase === 3 ? ' is-current' : ''}${phase >= 3 ? ' is-reached' : ''}`}>
      <div className="bp-station-icon bp-parameter-icon" aria-hidden="true">{selected.name}</div>
      <div className="bp-station-copy"><span>{selected.route}</span><p>{phase >= 3 ? local.length ? local.map(factor => fixed(factor.value, 4)).join(' × ') : 'Bias adds directly: × 1' : 'Keep the other eight settings fixed.'}</p></div>
      <div className="bp-station-value"><span>Loss slope at {selected.name}</span><strong data-testid="bp-local-gradient">{phase >= 3 ? signed(gradient) : '—'}</strong></div>
    </div>
    <p className="bp-focus-footnote">{phase === 0 ? 'The gap makes loss. Next, ask which changes would close it.' : phase === 1 ? 'Negative: a tiny rise in the output would lower loss.' : phase === 2 ? 'Multiply slopes to carry the effect through a bend.' : `The sign ${gradient > 0 ? 'flips on this branch. A tiny increase in ' + selected.name + ' raises' : 'stays negative. A tiny increase in ' + selected.name + ' lowers'} loss.`}</p>
  </figure>;
}

export function BackpropForwardFocus({ parameter, network, state }: { parameter: BackpropParameter; network: Network; state: 'Before' | 'After' | 'Proposed' }) {
  const route = backpropForwardRoute(network, parameter);
  const baseline = backpropForwardRoute(START, parameter);
  return <figure className={`bp-focus bp-forward-focus${state === 'Before' ? ' is-before' : ''}`} data-forward-state={state} aria-label={`${state} forward computation for the selected number`} aria-live="polite">
    <figcaption><span className="bp-focus-kicker">{state} · run the values forward</span><span className="bp-focus-key"><i />One connected route</span></figcaption>
    <ol className="bp-forward-route">{route.map((node, i) => <li key={node.id} data-computation={node.id} className={Math.abs(node.value - baseline[i].value) > 1e-10 ? 'is-changed' : ''}>
      <span className="bp-forward-node" aria-hidden="true">{i === 0 ? '↗' : i === route.length - 1 ? '◎' : '↓'}</span><div><span>{node.label}</span><small>{node.operation}</small></div><output data-value={node.value}>{fixed(node.value, node.places)}</output>
    </li>)}</ol>
  </figure>;
}
