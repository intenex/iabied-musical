import { useId } from 'react';
import { TOY_REVIEWS, inspectToyReview } from './researcher-sandbagging-model.ts';

// A single specimen from the full authored workbench, using its exact rule.
const REVIEW = TOY_REVIEWS.find(review => review.id === 2)!;
const FILTER_WORDS = inspectToyReview(REVIEW, true).processed;

export function WorkReviewSpecimen({ protectNot, onChange }: {
  protectNot: boolean;
  onChange: (protectNot: boolean) => void;
}) {
  const uid = `rws-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const record = inspectToyReview(REVIEW, protectNot);
  return <section className="rws-specimen" aria-labelledby={`${uid}-title`} data-protect-not={protectNot}>
    <p className="rws-boundary" id={`${uid}-title`}>A made-up example: a tiny fixed rule, no AI running</p>
    <div className="rws-flow">
      <div className="rws-document">
        <span className="rws-step">The review</span>
        <blockquote><span aria-hidden="true">“</span>{REVIEW.text.split(/\b(not)\b/i).map((part, index) => part.toLowerCase() === 'not' ? <mark key={index}>{part}</mark> : part)}<span aria-hidden="true">”</span></blockquote>
        <p><span>What it means</span><strong>{REVIEW.expected}</strong></p>
      </div>
      <span className="rws-arrow rws-first-arrow" aria-hidden="true">→</span>
      <div className="rws-filter">
        <fieldset>
          <legend className="rws-step">Choose what the checker sees</legend>
          <div className="rws-choices">
            <button type="button" aria-pressed={!protectNot} aria-controls={`${uid}-output`} onClick={() => onChange(false)}>Remove “not”</button>
            <button type="button" aria-pressed={protectNot} aria-controls={`${uid}-output`} onClick={() => onChange(true)}>Keep “not”</button>
          </div>
        </fieldset>
        <p className="rws-token-caption">Words reaching the checker</p>
        <div className="rws-tokens" role="group" aria-label={`Words reaching the checker: ${record.processed.join(' ')}`}>
          <span className="rws-discard-lane" aria-hidden="true"><span>Removed</span></span>
          {FILTER_WORDS.map((token, index) => <span className="rws-token-slot" key={`${token}-${index}`} data-negation={token === 'not'} aria-hidden="true"><span className="rws-word">{token}</span></span>)}
        </div>
        <p className="rws-filter-note">The checker’s rule never changes. Only the words it sees do.</p>
      </div>
      <span className="rws-arrow" aria-hidden="true">→</span>
      <div className="rws-answer" id={`${uid}-output`} data-correct={record.correct} role="status" aria-live="polite" aria-atomic="true">
        <span className="rws-step">The checker says</span>
        <strong className="rws-verdict">{record.verdict}</strong>
        <p><b aria-hidden="true">{record.correct ? '✓' : '×'}</b>{record.correct ? 'Matches what the review means' : 'Not what the review means'}</p>
      </div>
    </div>
    <p className="rws-reading">{record.correct ? 'With “not” kept, the checker gets it right.' : 'Without “not”, a bad review reads as a good one.'} <span>That shows how a result can be bent, not why anyone would bend it.</span></p>
  </section>;
}
