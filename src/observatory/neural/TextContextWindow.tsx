import { useId, useLayoutEffect, useRef, useState } from 'react';
import { TEXT_VOCAB, type TextModel } from './text-loop-model.ts';
import { compareTextWindows } from './text-context-window-model.ts';
import { useRepresentationTrace } from './useRepresentationTrace.ts';
import './text-context-window.css';

/** An inference-only view on a snapshot supplied by Text Loop. */
export function TextContextWindow({ model, updates }: { model: TextModel; updates: number }) {
  const uid = useId();
  const scene = useRef<HTMLDivElement>(null);
  const [olderBlue, setOlderBlue] = useState(false), [visibleOpens, setVisibleOpens] = useState(false);
  const result = compareTextWindows(model, olderBlue, visibleOpens);
  const trace = useRepresentationTrace(scene, 1);
  const phase = Math.min(2, Math.floor(trace.progress * 3));
  useLayoutEffect(() => { scene.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); }, []);
  function edit(which: 'older' | 'visible') {
    trace.finish();
    requestAnimationFrame(() => { const box = scene.current?.getBoundingClientRect(); if (box && (box.top < 0 || box.bottom > innerHeight)) scene.current?.scrollIntoView({block:'start',behavior:'instant'}); });
    if (which === 'older') setOlderBlue(value => !value); else setVisibleOpens(value => !value);
  }
  const phaseText = ['Keep only the last two tokens.', 'Feed those two IDs into the same frozen model.', 'Compare all twelve next-token probabilities.'][phase];
  return <div className="tcw-scene" ref={scene} data-progress={trace.progress} data-same-input={result.sameInput} data-updates={updates}>
    <header><h4 id={`${uid}-title`}>What can it still read?</h4><p>Change an older word. Can it reach the next prediction?</p></header>
    <div className="tcw-controls" role="group" aria-label="Edit sentence B only">
      <button aria-pressed={olderBlue} onClick={() => edit('older')}>Older: {olderBlue ? 'blue → red' : 'red → blue'}</button>
      <button aria-pressed={visibleOpens} onClick={() => edit('visible')}>In view: {visibleOpens ? 'opens → visits' : 'visits → opens'}</button>
    </div>
    <div className="tcw-tapes" aria-label="Two text histories and their two-token input windows">
      <div className="tcw-tape-key"><span>Excluded from input</span><span>Two-token window ↓</span></div>
      {[result.baseline, result.edited].map((tokens, lane) => <div className="tcw-tape" key={lane} data-lane={lane}>
        <b>{lane === 0 ? 'A' : 'B'}</b><div className="tcw-excluded">{tokens.slice(0, -2).map((token, index) => <span key={index} data-edited={lane === 1 && index === 1 && olderBlue}>{TEXT_VOCAB[token]}</span>)}</div><div className="tcw-included">{tokens.slice(-2).map((token, index) => <span key={index} data-edited={lane === 1 && index === 0 && visibleOpens}>{TEXT_VOCAB[token]}</span>)}</div>
      </div>)}
      <div className="tcw-transfer" aria-hidden="true"><span className="tcw-stop">No input wire</span><div className="tcw-wires"><i/><i/><b style={{ transform: `translateY(${Math.max(0, Math.min(1, (trace.progress - 1 / 3) * 3)) * 38}px)`, opacity: phase === 1 ? 1 : 0 }}>A</b><b style={{ transform: `translateY(${Math.max(0, Math.min(1, (trace.progress - 1 / 3) * 3)) * 38}px)`, opacity: phase === 1 ? 1 : 0 }}>B</b></div></div>
      <div className="tcw-model"><span>Same frozen model</span><strong>{result.contexts.map((context, lane) => <span key={lane}>{lane === 0 ? 'A' : 'B'}: {context.map(id => TEXT_VOCAB[id]).join(' · ')}</span>)}</strong><small>Snapshot after {updates} updates</small></div>
    </div>
    <div className="tcw-playback"><button onClick={trace.playing ? trace.pause : trace.progress < 1 ? trace.resume : trace.replay}>{trace.playing ? 'Pause read' : trace.progress < 1 ? 'Continue read' : 'Watch input'}</button><button onClick={trace.next}>Step read</button><span>{phase + 1} / 3</span></div>
    <p className="tcw-phase" aria-live={trace.playing ? 'off' : 'polite'}>{phaseText}</p>
    <div className="tcw-results" aria-label="Next-token probability comparison"><div className="tcw-result-head"><span>Token</span><b>A</b><b>B</b></div>{result.rows.map(row => <div key={row.id} className="tcw-result-row" data-token={row.id} data-a={row.a} data-b={row.b}><span>{row.id < 0 ? row.label : TEXT_VOCAB[row.id]}</span>{[row.a, row.b].map((p, column) => <div className="tcw-probability" key={column}><i style={{ width: `${p * 100}%` }} aria-hidden="true"/><output>{(p * 100).toFixed(1)}%</output></div>)}</div>)}<small>Each column: 100% across 12 tokens. Rounded; full preview stays shown during replay.</small></div>
    <p className="tcw-verdict" role="status">{result.sameInput ? 'Same two tokens → exactly identical probabilities. Older words never enter this calculation.' : 'Different input → compare the probabilities. A new distribution need not change the winning word.'}</p>
    <details className="tcw-exact"><summary>Why more training cannot recover the older word</summary><p>This feedforward model receives just two token IDs, with no hidden memory carried between predictions. If those IDs match, its next-token distribution must match for any weights. Training can change the shared rule; it cannot tell these two histories apart.</p><p>These are controlled text fragments, including an edited fragment that need not occur in the corpus. This comparison takes no training step, samples no word, and changes no sentence above. It does not test comprehension. Larger context windows and other architectures can use more information.</p><a href="#/learn/attention">Next: how attention combines information →</a><table><caption>All output probabilities · same 100% denominator</caption><thead><tr><th>Token</th><th>A</th><th>B</th></tr></thead><tbody>{TEXT_VOCAB.slice(1).map((token, index) => <tr key={token}><th>{token}</th><td>{(result.probabilities[0][index + 1] * 100).toFixed(6)}%</td><td>{(result.probabilities[1][index + 1] * 100).toFixed(6)}%</td></tr>)}</tbody></table><a href="https://www.jmlr.org/papers/v3/bengio03a.html" target="_blank" rel="noopener noreferrer">Bengio et al. (2003) · learned word vectors and finite context</a><p>Architecture reference; this classroom model and its two-token limit are our smaller implementation, not a reproduction of the paper’s reported results.</p></details>
  </div>;
}
