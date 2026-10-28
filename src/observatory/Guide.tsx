import { useRef, useState } from 'react';
import { SONGS } from '../content/catalog.ts';
import { CLAIM_SONG, GUIDE, guideHref } from './copy/backstage.ts';
import { ARGUMENT_CLAIMS } from './content.ts';
import './guide.css';
import { GuideWalkthrough } from './GuideWalkthrough.tsx';
import { preparedLearningQuestion } from './guide-walkthrough-model.ts';

const starters = ['Why doesn’t intelligence automatically make something kinder?', 'Make the strongest case that this book is wrong.', 'What evidence would actually change this argument?', 'I’m worried about both AI risk and the costs of stopping it.'];

/** the song a prepared question belongs to: a claim's song, or Grown, Not Crafted for a workshop chapter */
function songFor(claim?: string): string {
  if (!claim) return '';
  if (claim.startsWith('neural-')) return 'grown-not-crafted';
  return CLAIM_SONG[claim] ?? '';
}

/**
 * Talk it through: the written walkthrough (no AI), and for questions in your own words, the musical's one
 * guide. Backstage no longer runs a chat of its own; it hands the question to the guide on the song's page
 * (or The Argument), where the visitor sends it.
 */
export function Guide({ initialClaim }: { initialClaim?: string }) {
  const [surface, setSurface] = useState<'walkthrough' | 'ask'>(() => (initialClaim?.startsWith('neural-') ? 'ask' : 'walkthrough'));
  const [question, setQuestion] = useState(() => preparedLearningQuestion(initialClaim));
  const [song, setSong] = useState(() => songFor(initialClaim));
  const askTitle = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  function openAsk(claim?: string) {
    if (claim && ARGUMENT_CLAIMS.some(c => c.id === claim) && !song) setSong(CLAIM_SONG[claim] ?? '');
    setSurface('ask');
    requestAnimationFrame(() => { askTitle.current?.focus({ preventScroll: true }); askTitle.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); });
  }
  return <div className="ob-guide">
    <h1>{GUIDE.title}<br /><em>{GUIDE.titleEm}</em></h1>
    <p className="ob-room-lede">{GUIDE.lede}</p>
    <div className="gw-surface-switch" role="group" aria-label={GUIDE.switchLabel}>
      <button type="button" aria-pressed={surface === 'walkthrough'} onClick={() => setSurface('walkthrough')}>{GUIDE.walk}</button>
      <button type="button" aria-pressed={surface === 'ask'} onClick={() => openAsk()}>{GUIDE.ask}</button>
    </div>
    <div hidden={surface !== 'walkthrough'}><GuideWalkthrough key={initialClaim ?? 'choose'} initialClaim={initialClaim} onLive={() => openAsk(initialClaim)} onClaimChange={claimId => { if (!song) setSong(CLAIM_SONG[claimId] ?? ''); }} /></div>
    <section hidden={surface !== 'ask'} className="bs-ask" aria-labelledby="bs-ask-title">
      <h2 id="bs-ask-title" ref={askTitle} tabIndex={-1}>{GUIDE.askTitle}</h2>
      <p className="bs-ask-body">{GUIDE.askBody}</p>
      <form className="bs-ask-form" onSubmit={event => { event.preventDefault(); if (question.trim()) location.href = guideHref(question, song || undefined); }}>
        <label htmlFor="bs-ask-question">{GUIDE.questionLabel}</label>
        <textarea ref={input} id="bs-ask-question" rows={4} maxLength={300} value={question} onChange={e => setQuestion(e.target.value)} placeholder={GUIDE.placeholder} />
        <div className="bs-ask-row">
          <label className="bs-ask-song"><span>{GUIDE.songLabel}</span>
            <select value={song} onChange={e => setSong(e.target.value)}>
              <option value="">{GUIDE.songAny}</option>
              {SONGS.map(s => <option key={s.id} value={s.id}>{`No. ${String(s.n).padStart(2, '0')} · ${s.title}`}</option>)}
            </select>
          </label>
          <button type="submit" className="k-btn k-btn-primary" disabled={!question.trim()}>{GUIDE.go}</button>
        </div>
        <p className="bs-ask-note">{GUIDE.note}</p>
      </form>
      <p className="bs-ask-starters-title">{GUIDE.starters}</p>
      <ul className="bs-ask-starters">{starters.map(s => <li key={s}><button type="button" onClick={() => { setQuestion(s); input.current?.focus(); }}>{s}</button></li>)}</ul>
    </section>
  </div>;
}
