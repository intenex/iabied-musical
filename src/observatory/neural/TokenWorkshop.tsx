import { memo, useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_TOY_TOKENIZER, TOKEN_WORKSHOP_CORPUS, TOKEN_WORKSHOP_HELD_OUT, TOKEN_WORKSHOP_MERGES, decodeToyIds, encodeToyText, toyCharacters, trainToyTokenizer, visibleToyText, type ToyMerge, type ToyPiece } from './token-workshop-model.ts';
import './token-workshop.css';

const examples = [
  { label: 'Unseen words', text: TOKEN_WORKSHOP_HELD_OUT },
  { label: 'Familiar words', text: 'low lower' },
  { label: 'Extra spaces', text: '  lowest  newer\n' },
];
const richerCorpus = TOKEN_WORKSHOP_CORPUS.map(item => ({ ...item, count: item.word === 'lower' ? 12 : item.count }));
const pieceKey = (piece: ToyPiece) => `${piece.sourceStart}:${piece.sourceEnd}:${piece.wordEnd ? 'end' : 'text'}`;
const describePiece = (piece: ToyPiece) => piece.text === '' ? 'end-of-word marker' : `${JSON.stringify(piece.text)}${piece.wordEnd ? ', with end-of-word marker' : ''}`;
type Box = { left: number; top: number; width: number; height: number; piece: ToyPiece };

/** A finite, user-triggered FLIP transition: tiles move from their actual previous positions. */
function PieceTape({ pieces, active, whole = false, ids = false, label }: { pieces: readonly ToyPiece[]; active: boolean; whole?: boolean; ids?: boolean; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  const previous = useRef(new Map<string, Box>());
  useLayoutEffect(() => {
    if (!active) { previous.current.clear(); return; }
    if (!root.current) return;
    const origin = root.current.getBoundingClientRect(), next = new Map<string, Box>(), animations: Animation[] = [];
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)'), reduceMotion = motionPreference.matches;
    for (const element of root.current.querySelectorAll<HTMLElement>('[data-piece]')) {
      const piece = pieces[Number(element.dataset.piece)], box = element.getBoundingClientRect(), key = pieceKey(piece);
      const current = { left: box.left - origin.left, top: box.top - origin.top, width: box.width, height: box.height, piece };
      next.set(key, current);
      if (reduceMotion || !previous.current.size) continue;
      const exact = previous.current.get(key);
      const merged = exact ? [exact] : [...previous.current.values()].filter(old => old.piece.sourceStart >= piece.sourceStart && old.piece.sourceEnd <= piece.sourceEnd && (!old.piece.wordEnd || piece.wordEnd));
      if (merged.length) {
        const left = Math.min(...merged.map(old => old.left)), top = Math.min(...merged.map(old => old.top));
        const right = Math.max(...merged.map(old => old.left + old.width));
        animations.push(element.animate([
          { transform: `translate(${left - current.left}px, ${top - current.top}px) scaleX(${Math.max(.2, Math.min(4, (right - left) / Math.max(1, current.width)))})`, background: '#295449' },
          { transform: 'translate(0, 0) scaleX(1)' },
        ], { duration: 440, easing: 'cubic-bezier(.2,.75,.25,1)' }));
      } else animations.push(element.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 300 }));
    }
    previous.current = next;
    const cancelAnimations = () => animations.forEach(animation => animation.cancel());
    const stopForReducedMotion = () => { if (motionPreference.matches) cancelAnimations(); };
    if (animations.length) motionPreference.addEventListener('change', stopForReducedMotion);
    return () => { cancelAnimations(); motionPreference.removeEventListener('change', stopForReducedMotion); };
  }, [pieces, active, whole, ids]);
  return <div ref={root} className={`tkw-tape${whole ? ' is-whole' : ''}${ids ? ' with-ids' : ''}`} role={whole ? 'img' : 'list'} aria-label={label}>
    {pieces.map((piece, index) => <span key={pieceKey(piece)} data-piece={index} data-token-id={piece.id} className={`tkw-piece${piece.wordEnd ? ' is-boundary' : ''}${/\s/u.test(piece.text) ? ' is-space' : ''}${piece.text.length > 1 ? ' is-merged' : ''}`} role={whole ? undefined : 'listitem'} aria-hidden={whole || undefined} aria-label={`Token ${index + 1}: ${describePiece(piece)}${ids ? `, ID ${piece.id}` : ''}`}>
      <span aria-hidden="true">{whole ? piece.text : visibleToyText(piece)}</span>{ids && <small aria-hidden="true">ID {piece.id}</small>}
    </span>)}
    {!pieces.length && <span className="tkw-empty">No text to split.</span>}
  </div>;
}

/** First open mounts the lesson; closing retains memory while stopping all tile motion. */
export const TokenWorkshop = memo(function TokenWorkshop({ active }: { active: boolean }) {
  const uid = useId();
  const [text, setText] = useState(TOKEN_WORKSHOP_HELD_OUT);
  const [stage, setStage] = useState(0);
  const [frozen, setFrozen] = useState<{ rules: readonly ToyMerge[]; label: string }>({ rules: DEFAULT_TOY_TOKENIZER.rules, label: 'original corpus' });
  const [applied, setApplied] = useState(0);
  const [trainingOpen, setTrainingOpen] = useState(false);
  const [trainingMounted, setTrainingMounted] = useState(false);
  const pieces = useMemo(() => stage === 0 ? toyCharacters(text, false) : encodeToyText(text, frozen.rules, applied), [text, stage, frozen.rules, applied]);
  const decoded = useMemo(() => stage === 3 ? decodeToyIds(pieces.map(piece => piece.id), frozen.rules) : '', [stage, pieces, frozen.rules]);
  const words = useMemo(() => text.match(/\S+/gu) ?? [], [text]);
  const unseen = words.length > 0 && words.every(word => !TOKEN_WORKSHOP_CORPUS.some(item => item.word === word));
  const status = stage === 0 ? 'Start with the exact text. Nothing has been predicted.' : stage === 1 ? 'Characters are separate. Spaces have their own tiles; · marks a word’s end.' : stage === 2 ? `${applied} of ${frozen.rules.length} frozen rules applied. These pieces are tokens, even when they are only part of a word.` : 'The IDs decode to the exact original text. No neural weights changed.';
  function chooseText(value: string) { setText(value); setStage(0); setApplied(0); }
  function advance() {
    if (stage === 0) { setStage(1); setApplied(0); }
    else if (stage === 1) { setStage(2); setApplied(frozen.rules.length); }
    else if (stage === 2) setStage(3);
    else { setStage(0); setApplied(0); }
  }
  const freezeRules = useCallback((rules: readonly ToyMerge[], label: string) => {
    setFrozen({ rules, label }); setStage(0); setApplied(0);
  }, []);
  return <section className="tkw-workshop" aria-labelledby={`${uid}-title`} data-stage={stage} data-rule-count={frozen.rules.length} data-active={active}>
    <header className="tkw-intro"><div><span className="tkw-eyebrow">A token can be part of a word</span><h4 id={`${uid}-title`}>Same text. Smaller pieces.</h4><p>A tokenizer turns text into numbered pieces before a neural model reads it. Watch the boundaries change.</p></div><span className="tkw-stamp">Separate experiment<br />No neural training</span></header>
    <div className="tkw-examples" role="group" aria-label="Choose text to tokenize">{examples.map(example => <button key={example.label} aria-pressed={text === example.text} onClick={() => chooseText(example.text)}>{example.label}</button>)}</div>
    <div className="tkw-experiment">
      <div className="tkw-tape-label"><strong>{['Text before tokenization', 'Start with characters', 'Merge into learned pieces', 'Every piece has an ID'][stage]}</strong><span>{stage === 0 ? `${words.length} ${words.length === 1 ? 'word' : 'words'}` : `${pieces.length} tokens, including markers`}</span></div>
      <PieceTape pieces={pieces} active={active} whole={stage === 0} ids={stage === 3} label={stage === 0 ? `Original text ${JSON.stringify(text)}` : 'Exact token pieces in reading order'} />
      <p className="tkw-key"><span><b>␠</b> one space</span><span><b>⇥</b> tab</span><span><b>↵</b> line break</span><span><b>·</b> word-end marker, emits no text</span></p>
      <div className="tkw-actions"><button className="tkw-primary" onClick={advance}>{['Split this text', 'Merge learned pieces', 'Reveal token IDs', 'Replay the split'][stage]} <span aria-hidden="true">{stage === 3 ? '↺' : '→'}</span></button>{stage > 0 && <button className="tkw-reset" onClick={() => { setStage(0); setApplied(0); }}>Start over</button>}<span className="tkw-step">{stage + 1} / 4</span></div>
      <p className="tkw-status" role="status">{status}</p>
      {stage === 3 && <div className="tkw-receipt" data-roundtrip={decoded === text}><span className="tkw-eyebrow">Decode these IDs → the original text</span><code className="tkw-id-sequence">[{pieces.map(piece => piece.id).join(', ')}]</code><pre aria-label="Reconstructed exact text">{decoded || '(empty text)'}</pre><p><strong>{decoded === text ? 'Exact match' : 'Reconstruction differs'}</strong> · spaces, case and line breaks preserved</p><code className="tkw-escaped">Visible escapes: {JSON.stringify(decoded)}</code></div>}
      <p className="tkw-frozen">Using <strong>{frozen.rules.length} frozen merge rules</strong> from the {frozen.label}.{unseen ? ' No word in this text appears in the four-word training corpus.' : text === 'low lower' ? ' Both words appear in the training corpus.' : ' Encoding this text adds no new merge rules.'}</p>
      <details className="tkw-rule-replay"><summary>Watch one frozen rule at a time</summary><p>Rules are tried in their learned order. A rule can have no matching pair in this text.</p><div className="tkw-inline-actions"><button onClick={() => { setStage(1); setApplied(0); }}>Reset to characters</button><button disabled={stage === 0 || applied >= frozen.rules.length} onClick={() => { setApplied(value => value + 1); setStage(2); }}>{applied < frozen.rules.length ? `Apply ${visibleToyText(frozen.rules[applied].left)} + ${visibleToyText(frozen.rules[applied].right)} → ${visibleToyText(frozen.rules[applied].result)}` : 'All rules applied'}</button></div><p className="tkw-rule-counter">{applied} / {frozen.rules.length} rules applied · IDs are assigned labels, not scores or meanings.</p></details>
    </div>
    <details className="tkw-disclosure" onToggle={event => { if (event.target === event.currentTarget) { setTrainingOpen(event.currentTarget.open); if (event.currentTarget.open) setTrainingMounted(true); } }}><summary>How were these pieces learned?<span>Count pairs → merge → freeze the rules</span></summary>{trainingMounted && <TokenizerTraining active={active && trainingOpen} onFreeze={freezeRules} />}</details>
    <details className="tkw-disclosure tkw-method"><summary>Try your own text &amp; inspect the method<span>Exact spaces, IDs, source and limits</span></summary><div className="tkw-method-body"><label htmlFor={`${uid}-input`}>Text to split<textarea id={`${uid}-input`} value={text} maxLength={80} spellCheck={false} onChange={event => chooseText(event.target.value)} /></label><p>Edits restart the visual split. Uppercase letters, punctuation and characters outside the corpus remain separate character tokens unless a frozen rule matches. Nothing is trimmed or normalized.</p><dl><div><dt>Spaces and boundaries</dt><dd>Each whitespace character gets its own token. The extra · marker marks the end of a non-whitespace run; it adds no text when decoded. A literal “·” in your text is a different character token.</dd></div><div><dt>Exact ID convention</dt><dd>ID 0 is the boundary marker. Learned pieces receive IDs 1–10 in creation order. A raw character’s ID is its Unicode code point plus 32. This fixed toy fallback preserves unseen characters; it is deliberately much larger than a practical tokenizer’s starting alphabet.</dd></div><div><dt>Deterministic choices</dt><dd>Count every adjacent pair position, multiplied by the word’s frequency. For equal counts, compare the left piece, then the right piece, in Unicode code-point order; a shorter prefix comes first, and an otherwise equal unmarked piece precedes a marked one. Replace pairs from left to right without overlap. Merges never cross whitespace.</dd></div><div><dt>Two different kinds of learning</dt><dd>Tokenizer training counts adjacent pieces and records merge rules. Neural training changes numerical weights to improve predictions. This workshop does the first; the sentence model above does the second with its own fixed word-level vocabulary. These rules do not replace that vocabulary.</dd></div></dl><a href="https://aclanthology.org/P16-1162.pdf#page=3" target="_blank" rel="noopener noreferrer">Sennrich, Haddow &amp; Birch (2016) · §3.2 and Algorithm 1 ↗</a><p>The paper adapts BPE to merge characters and character sequences within words, then applies learned operations to new text. The original four words and counts here come from Algorithm 1. Our explicit tie rule, Unicode ID scheme, separate exact whitespace tokens and ten-merge limit are teaching choices. This is character-level BPE, not a production byte tokenizer, and it does not measure language-model quality.</p></div></details>
  </section>;
});

const TokenizerTraining = memo(function TokenizerTraining({ active, onFreeze }: { active: boolean; onFreeze: (rules: readonly ToyMerge[], label: string) => void }) {
  const uid = useId();
  const [richer, setRicher] = useState(false), [count, setCount] = useState(0), [message, setMessage] = useState('');
  const frame = useMemo(() => trainToyTokenizer(richer ? richerCorpus : TOKEN_WORKSHOP_CORPUS, count), [richer, count]);
  const next = frame.candidates[0];
  const latest = frame.rules.at(-1);
  return <div className="tkw-training" data-active={active}>
    <header><h5>Learn a tokenizer, one merge at a time.</h5><p>These four words are the entire training data. “× 6” means six occurrences; those repeats count.</p></header>
    <label className="tkw-corpus-choice" htmlFor={`${uid}-corpus`}>Training counts<select id={`${uid}-corpus`} value={richer ? 'richer' : 'original'} onChange={event => { setRicher(event.target.value === 'richer'); setCount(0); setMessage('Counts changed. Learning restarts from characters; the frozen rules above stay the same.'); }}><option value="original">Original · low ×5, lower ×2, newest ×6, widest ×3</option><option value="richer">More “lower” · change lower ×2 to ×12</option></select></label>
    <div className="tkw-corpus" aria-label="Complete weighted tokenizer training corpus">{frame.words.map(row => <div className="tkw-corpus-row" key={row.word}><span><strong>{row.word}</strong><small>× {row.count}</small></span><PieceTape pieces={row.pieces} active={active} label={`${row.word}, frequency ${row.count}, current pieces`} /></div>)}</div>
    <div className="tkw-pair-choice"><span className="tkw-eyebrow">Next most frequent pair</span>{next ? <><strong>{visibleToyText(next.left)} <i>+</i> {visibleToyText(next.right)} <i>→</i> {visibleToyText({ text: next.left.text + next.right.text, wordEnd: next.right.wordEnd })}</strong><p><b>{next.count}</b> weighted adjacent positions{frame.candidates[1]?.count === next.count ? ' · tie resolved by the stated lexical rule' : ''}</p></> : <p>No adjacent pairs remain.</p>}</div>
    <div className="tkw-inline-actions"><button className="tkw-primary" disabled={count >= TOKEN_WORKSHOP_MERGES || !next} onClick={() => { setCount(value => value + 1); setMessage(''); }}>Learn next merge <span aria-hidden="true">→</span></button><button onClick={() => { setCount(TOKEN_WORKSHOP_MERGES); setMessage('All ten rules learned from these counts.'); }} disabled={count >= TOKEN_WORKSHOP_MERGES}>Learn all 10</button><button disabled={count === 0} onClick={() => { setCount(0); setMessage('Training reset to characters. Frozen rules above are unchanged.'); }}>Reset learning</button></div>
    <p className="tkw-training-status" role="status">{message || (latest ? `Merge ${count}: ${visibleToyText(latest.left)} + ${visibleToyText(latest.right)} became ${visibleToyText(latest.result)}. Only the tokenizer’s rules changed.` : next ? `No merges yet. ${visibleToyText(next.left)} + ${visibleToyText(next.right)} leads with ${next.count} weighted positions${frame.candidates[1]?.count === next.count ? ', after resolving the tie' : ''}.` : 'No adjacent pairs remain.')}</p>
    <div className="tkw-freeze"><div><strong>{frame.rules.length} / {TOKEN_WORKSHOP_MERGES} rules learned</strong><p>Freeze this rule list, then try it on the text above. The test text never contributes pair counts.</p></div><button onClick={() => { onFreeze(frame.rules, richer ? 'more-“lower” corpus' : 'original corpus'); setMessage(`${frame.rules.length} rules frozen for the text above. Use “Split this text” to try them.`); }}>Use these {frame.rules.length} rules ↑</button></div>
    <details className="tkw-rule-ledger"><summary>Inspect the exact rules &amp; pair counts</summary><ol>{frame.rules.map(rule => <li key={rule.rank}><code>{visibleToyText(rule.left)} + {visibleToyText(rule.right)} → {visibleToyText(rule.result)}</code><span>{rule.count} positions · ID {rule.result.id}</span></li>)}</ol>{!frame.rules.length && <p>No learned rules yet.</p>}<table><caption>Current adjacent pairs · before the next merge</caption><thead><tr><th>Left</th><th>Right</th><th>Weighted count</th></tr></thead><tbody>{frame.candidates.map(pair => <tr key={`${pair.left.id}:${pair.right.id}`}><td>{visibleToyText(pair.left)}</td><td>{visibleToyText(pair.right)}</td><td>{pair.count}</td></tr>)}</tbody></table><p>Counts include overlapping positions. For “aaaa,” three “a + a” positions are counted, but one merge pass creates two “aa” pieces.</p></details>
  </div>;
});
