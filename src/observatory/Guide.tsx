import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ARGUMENT_CLAIMS } from './content.ts';
import { prepareGuideRequest } from './guide-model.ts';
import { GuideAnswer } from './GuideAnswer.tsx';
import { readGuideStream, type GuideSource } from './guide-stream.ts';
import { SourcePeek } from './SourcePeek.tsx';
import { GuideReadingBar } from './GuideReadingBar.tsx';
import { GuideSourceDialog } from './GuideSourceDialog.tsx';
import './guide.css';
import { GuideWalkthrough } from './GuideWalkthrough.tsx';
import { preparedLearningQuestion, walkthroughLiveClaim } from './guide-walkthrough-model.ts';

type Mode = 'explain' | 'challenge' | 'socratic';
type Message = { role: 'user' | 'assistant'; content: string; sources?: GuideSource[]; provider?: string; model?: string; fallbackUsed?: boolean; status?: 'streaming' | 'complete' | 'incomplete' };
type Availability = { enabled: boolean; availableProviders?: string[]; requiresAccessCode?: boolean };
const modes = [
  { id: 'explain' as const, title: 'Make it clear', description: 'Explain the idea without assuming background knowledge.' },
  { id: 'challenge' as const, title: 'Make the strongest objection', description: 'Test the book’s reasoning rather than defend it automatically.' },
  { id: 'socratic' as const, title: 'Work through a question', description: 'Answer one question at a time to find which claim you doubt.' },
];
const starters = ['Why doesn’t intelligence automatically make something kinder?', 'Make the strongest case that this book is wrong.', 'What evidence would actually change this argument?', 'I’m worried about both AI risk and the costs of stopping it.'];
const modelLabels: Record<string, string> = { 'claude-opus-5-5': 'Claude Opus 5.5', 'claude-sonnet-5-5': 'Claude Sonnet 5.5', 'gpt-6-luna': 'GPT-6 Luna', 'gpt-5.6-terra': 'GPT-5.6 Terra', 'MiniMax-M3.1-Flash': 'MiniMax M3.1 Flash', 'MiniMax-M3': 'MiniMax M3' };

export function Guide({ initialClaim }: { initialClaim?: string }) {
  const [surface, setSurface] = useState<'walkthrough' | 'live'>('walkthrough');
  const [authoredSelection, setAuthoredSelection] = useState<{ origin?: string; claimId: string } | null>(null);
  const [liveDraftEdited, setLiveDraftEdited] = useState(false);
  const [liveContextEdited, setLiveContextEdited] = useState(false);
  const liveTitle = useRef<HTMLHeadingElement>(null);
  function openLive() {
    setClaimId(walkthroughLiveClaim({ currentClaim: claimId, selectedClaim: authoredSelection?.origin === initialClaim ? authoredSelection?.claimId : undefined, hasConversation: messages.length > 0 || busy, draftEdited: liveDraftEdited, contextEdited: liveContextEdited }));
    setSurface('live');
    requestAnimationFrame(() => { liveTitle.current?.focus({ preventScroll: true }); liveTitle.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); });
  }
  const [status, setStatus] = useState<Availability | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [mode, setMode] = useState<Mode>('explain');
  const [claimId, setClaimId] = useState(ARGUMENT_CLAIMS.some(c => c.id === initialClaim) ? initialClaim! : '');
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState(() => preparedLearningQuestion(initialClaim));
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [codeError, setCodeError] = useState('');
  const [streamStatus, setStreamStatus] = useState('');
  const completedHistory = useRef<Message[]>([]);
  const abort = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const latestAnswer = useRef<HTMLElement>(null);
  const latestTextEnd = useRef<HTMLSpanElement>(null);
  const [selectedSource, setSelectedSource] = useState<GuideSource | null>(null);
  const citationTrigger = useRef<HTMLAnchorElement | null>(null);
  function inspectSource(source: GuideSource, event: MouseEvent<HTMLAnchorElement>) {
    if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    citationTrigger.current=event.currentTarget;
    setSelectedSource(source);
  }
  useEffect(()=>{
    if(selectedSource||!citationTrigger.current)return;
    (citationTrigger.current.isConnected?citationTrigger.current:latestAnswer.current)?.focus({preventScroll:true});
    citationTrigger.current=null;
  },[selectedSource]);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/observatory', { signal: controller.signal, headers: { Accept: 'application/json' } }).then(async r => {
      if (!r.ok || !r.headers.get('content-type')?.includes('application/json')) throw new Error('unavailable');
      const value = await r.json() as Availability;
      if (typeof value.enabled !== 'boolean') throw new Error('unavailable');
      setStatus(value);
    }).catch(e => { if (e.name !== 'AbortError') setStatusError(true); });
    return () => { controller.abort(); abort.current?.abort(); };
  }, []);
  useEffect(() => { if (messages.length) log.current?.scrollIntoView({ block: 'end', behavior: 'instant' }); }, [messages.length]);
  const available = status?.enabled === true;
  async function send() {
    if (busy || !question.trim() || !available) return;
    setError('');
    setCodeError('');
    if (!code.trim()) {
      setCodeError('Enter the host’s access code to start a conversation.');
      requestAnimationFrame(() => codeInput.current?.focus());
      return;
    }
    const user: Message = { role: 'user', content: question.trim() };
    const history = [...completedHistory.current, user];
    const outgoing = prepareGuideRequest(history, mode, claimId || undefined);
    const controller = new AbortController(); abort.current = controller;
    let answer: Message = { role: 'assistant', content: '', status: 'streaming' };
    setMessages([...history, answer]);
    setBusy(true); setStreamStatus('Connecting to the guide…');
    const timer = window.setTimeout(() => controller.abort(), 48_000);
    try {
      const response = await fetch('/api/observatory', {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson', Authorization: `Bearer ${code.trim()}` },
        body: JSON.stringify(outgoing),
      });
      await readGuideStream(response, event => {
        if (event.type === 'status') { setStreamStatus(event.message); return; }
        if (event.type === 'meta') answer = { ...answer, provider: event.provider, model: event.model, fallbackUsed: event.fallbackUsed, sources: event.sources };
        if (event.type === 'delta') { answer = { ...answer, content: answer.content + event.text }; setStreamStatus('The guide is answering…'); }
        setMessages([...history, answer]);
      });
      answer = { ...answer, status: 'complete' };
      completedHistory.current = [...history, answer];
      setMessages(completedHistory.current); setStreamStatus('Answer complete.');
      setQuestion('');
    } catch (e) {
      setMessages(answer.content ? [...history, { ...answer, status: 'incomplete' }] : history);
      setError(e instanceof Error && e.name === 'AbortError' ? 'The request stopped. Your question is still here; you can send it again.' : e instanceof Error ? e.message : 'The guide couldn’t answer right now.');
    } finally { clearTimeout(timer); abort.current = null; setBusy(false); }
  }
  return <div className="ob-guide"><p className="ob-kicker">The Dialogue Room</p><h1>A question is<br /><em>a place to begin.</em></h1><p className="ob-room-lede">Explore a written walkthrough at your pace, or choose a live AI conversation with the host’s invitation.</p>
    <div className="gw-surface-switch" role="group" aria-label="Choose written guidance or live AI"><button type="button" aria-pressed={surface === 'walkthrough'} disabled={busy} onClick={() => setSurface('walkthrough')}>Authored walkthrough</button><button type="button" aria-pressed={surface === 'live'} onClick={openLive}>Live AI conversation · invitation required</button></div>
    <div hidden={surface !== 'walkthrough'}><GuideWalkthrough key={initialClaim ?? 'choose'} initialClaim={initialClaim} onLive={openLive} onClaimChange={claimId => setAuthoredSelection({ origin: initialClaim, claimId })}/></div>
    <div hidden={surface !== 'live'} data-guide-live><h2 ref={liveTitle} tabIndex={-1}>Ask the live AI guide</h2>
    <div className="ob-guide-modes" role="group" aria-label="Choose the guide’s approach">{modes.map(m => <button key={m.id} aria-pressed={mode === m.id} onClick={() => setMode(m.id)} disabled={busy}><strong>{m.title}</strong><span>{m.description}</span></button>)}</div>
    <div className="ob-guide-grid"><section className="ob-panel ob-guide-chat" aria-label="Conversation with the guide">
      {!available && <div className="ob-guide-availability" role="status"><h2>{statusError ? 'The guide isn’t connected here yet.' : status === null ? 'Checking whether the guide is available…' : 'The live guide is not enabled here yet.'}</h2><p>You can still read the arguments and objections or try the experiments. To answer new questions, this guide needs an AI service connected by the host and an access code.</p><a className="ob-text-link" href="#/objections">Read the objections and replies →</a></div>}
      {available && !messages.length && <div className="ob-guide-welcome"><span className="ob-guide-seat" aria-hidden="true">“</span><h2>Start with what you actually think.</h2><p>No need to phrase it politely for the book. A good explanation should survive a hard question.</p><div className="ob-guide-starters">{starters.map(s => <button key={s} onClick={() => { setQuestion(s); setLiveDraftEdited(true); input.current?.focus(); }}>{s}<span aria-hidden="true">↗</span></button>)}</div></div>}
      <div className="ob-guide-log" ref={log} role="log" aria-label="Conversation" aria-live="off" aria-busy={busy}>{messages.map((m, i) => <article className={`ob-guide-message ob-guide-${m.role}`} key={i} ref={i===messages.length-1&&m.role==='assistant'?latestAnswer:undefined} tabIndex={-1}><p className="ob-kicker">{m.role === 'user' ? 'You' : m.model || m.provider ? `Guide · ${(m.model && modelLabels[m.model]) || m.provider || 'AI'}` : 'Guide'}{m.fallbackUsed ? ' · fallback provider' : ''}</p><GuideAnswer text={m.content} sources={m.sources ?? []} onCitation={m.role==='assistant'?inspectSource:undefined} />{i===messages.length-1&&m.role==='assistant'&&<span ref={latestTextEnd} className="ob-guide-answer-end" tabIndex={-1} aria-label="End of latest guide answer"/>}{m.status === 'streaming' && <span className="ob-guide-caret" aria-hidden="true" />}{m.status === 'incomplete' && <p className="ob-guide-incomplete">This answer stopped before it was finished.</p>}{m.sources && m.sources.length > 0 && <details><summary>Source material supplied to this answer</summary><p className="ob-small ob-muted">These references were supplied as context. They are not independent verification of every sentence in the reply.</p><ol>{m.sources.map(s => <li key={s.id}>{s.researchId ? <a href={`#/research/${encodeURIComponent(s.researchId)}`} aria-haspopup="dialog" onClick={event=>inspectSource(s,event)}>{s.title}</a> : s.objectionId ? <a href={`#/objections/${encodeURIComponent(s.objectionId)}`} aria-haspopup="dialog" onClick={event=>inspectSource(s,event)}>{s.title}</a> : s.url && /^https:\/\//.test(s.url) ? <a href={s.url} target="_blank" rel="noreferrer" aria-haspopup="dialog" onClick={event=>inspectSource(s,event)}>{s.title} ↗</a> : s.claimId ? <a href={`#/map/${encodeURIComponent(s.claimId)}`} aria-haspopup="dialog" onClick={event=>inspectSource(s,event)}>{s.title}</a> : s.title}{s.locator && <span>{s.locator}</span>}</li>)}</ol></details>}{m.role === 'assistant' && <SourcePeek ids={(m.sources ?? []).flatMap(s => s.researchId ? [s.researchId] : [])} title="See the research" compact contextInNewTab />}</article>)}</div>
      <p className="ob-sr-only" role="status">{streamStatus}</p>
      {busy && <p className="ob-guide-thinking">{streamStatus}</p>}
      <GuideReadingBar busy={busy} hasAnswer={messages.at(-1)?.role==='assistant'&&!!messages.at(-1)?.content} turn={messages.length} start={latestAnswer} end={latestTextEnd} composer={input} onStop={()=>abort.current?.abort()}/>
      {preparedLearningQuestion(initialClaim) && !messages.length && <p className="ob-small ob-muted">A workshop question is ready below. Edit it as you like, then send it when you’re ready. Nothing is sent automatically.</p>}
      <form className="ob-guide-form" onSubmit={e => { e.preventDefault(); void send(); }}>
        <label htmlFor="ob-guide-question">Your question or objection</label>
        <textarea ref={input} id="ob-guide-question" rows={4} maxLength={2000} value={question} onChange={e => { setQuestion(e.target.value); setLiveDraftEdited(true); }} placeholder="The part I don’t buy is…" disabled={busy} />
        <div className="ob-guide-before-send">
          <div className="ob-guide-privacy"><p className="ob-kicker">Before you send</p><p>Your question and recent conversation go to the host’s AI provider. Field notes are never included. Leaving clears the conversation shown here. Don’t include information you want to keep private.</p><a className="ob-text-link" href="#/sources" target="_blank" rel="noopener noreferrer">Sources, privacy &amp; limits in a new tab ↗</a></div>
          {available && <div className="ob-guide-access">
            <label htmlFor="ob-guide-code">Host’s access code</label>
            <input ref={codeInput} id="ob-guide-code" type="password" value={code} onChange={e => { setCode(e.target.value); if (codeError) setCodeError(''); }} aria-invalid={Boolean(codeError)} aria-describedby={`ob-guide-code-hint${codeError ? ' ob-guide-code-error' : ''}`} autoComplete="off" spellCheck={false} placeholder="Enter your invitation code" disabled={busy} />
            <span id="ob-guide-code-hint" className="ob-small ob-muted">Use the code from your host. Kept only while this page is open.</span>
            {codeError && <p id="ob-guide-code-error" className="ob-guide-error" role="alert">{codeError}</p>}
          </div>}
        </div>
        <div className="ob-guide-send"><span>{question.length} / 2,000</span><button type="submit" className="ob-button ob-button-primary" disabled={!available || busy || !question.trim()}>{busy ? 'Thinking…' : 'Send to the guide ↗'}</button></div>{error && <p className="ob-guide-error" role="alert">{error}</p>}
      </form>
      {messages.length > 0 && <button className="ob-text-link" disabled={busy} onClick={() => { completedHistory.current = []; setMessages([]); setError(''); setCodeError(''); setStreamStatus(''); }}>Start a fresh conversation</button>}
    </section><aside className="ob-guide-sidebar"><section className="ob-panel"><p className="ob-kicker">Keep the argument in view</p><label htmlFor="ob-guide-context">Choose a claim to discuss</label><select id="ob-guide-context" value={claimId} onChange={e => { setClaimId(e.target.value); setLiveContextEdited(true); }} disabled={busy}><option value="">Let my question lead</option>{ARGUMENT_CLAIMS.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>{claimId && <a className="ob-text-link" href={`#/map/${claimId}`} target="_blank" rel="noopener noreferrer">Inspect this claim’s sources in a new tab ↗</a>}<p className="ob-small ob-muted">The guide uses this companion’s summaries and source references. It does not browse live or have the whole book in front of it.</p></section><section className="ob-panel"><p className="ob-kicker">Optional detail</p><details className="ob-guide-provider"><summary>Which AI provider answers?</summary><p>Claude is preferred. If a provider reports exhausted credits or quota, a configured fallback from OpenAI or MiniMax can answer instead. The answer names the model used.</p></details></section></aside></div>
    </div>
    {selectedSource&&<GuideSourceDialog key={selectedSource.id} source={selectedSource} busy={busy} onClose={()=>setSelectedSource(null)} onStop={()=>abort.current?.abort()}/>}
  </div>;
}
