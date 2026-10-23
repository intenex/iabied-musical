import { useState } from 'react';
import { LEARNING_TOPICS, type LearningRecord } from './learning-model.ts';
import { practiceReceipts } from './challenge-metadata.ts';

type Receipt = ReturnType<typeof practiceReceipts>[number];
const confidenceLabels = { guess: 'a guess', unsure: 'not sure yet', confident: 'confident' };
function SavedTime({ at }: { at: number }) {
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? <>Date unavailable</> : <time dateTime={date.toISOString()}>{date.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time>;
}
function ReceiptFacts({ record }: { record: LearningRecord }) {
  return <div className="pc-receipt-facts">
    <p><strong>First prediction:</strong> {record.firstCorrect ? 'correct' : 'not correct'}{record.firstConfidence ? <> · {confidenceLabels[record.firstConfidence]}</> : ' · confidence not recorded'}</p>
    <p><strong>{record.solvedAt !== undefined ? 'Correct at least once' : 'No correct answer recorded yet'}</strong> · {record.attempts} {record.attempts === 1 ? 'attempt' : 'attempts'}{record.retestedAt !== undefined ? <> · successful delayed retest on <SavedTime at={record.retestedAt}/></> : null}</p>
    <p className="pc-receipt-date">Last attempted <SavedTime at={record.lastAttemptAt}/></p>
  </div>;
}
/** This is a summary of saved fields, not a replay or an inferred latest answer. */
export function PracticeReceipt({ receipts, highlightedId, onRevealExplanation }: { receipts: Receipt[]; highlightedId?: string; onRevealExplanation?: (id:string) => void }) {
  const [limit, setLimit] = useState(6);
  const recent = receipts.find(item => item.record.id === highlightedId) ?? receipts[0];
  const others = receipts.filter(item => item !== recent);
  if (!recent) return <section className="pc-saved-practice pc-receipt-empty" aria-labelledby="pc-saved-title"><p className="ob-kicker">Your local practice</p><h2 id="pc-saved-title">Your first prediction starts a record.</h2><p>Answer a question in any room to keep its name, first prediction and confidence here. Opening rooms and moving controls add no practice credit.</p></section>;
  const label = LEARNING_TOPICS.find(topic => topic.id === recent.record.topic)?.label ?? 'Practice';
  return <section className="pc-saved-practice" aria-labelledby="pc-saved-title">
    <div className="pc-receipt-heading"><p className="ob-kicker">{highlightedId === recent.record.id ? 'From this trail stop' : 'Most recently practiced'}</p><span>{label}</span></div>
    <h2 id="pc-saved-title">{recent.metadata?.title ?? 'Question from another edition'}</h2>
    {recent.metadata ? <ReceiptExplanation key={recent.record.id} id={recent.record.id} distinction={recent.metadata.distinction} onReveal={onRevealExplanation}/> : <p className="pc-receipt-distinction">This edition has no authored description for <code>{recent.record.id}</code>. Its saved evidence is shown below.</p>}
    <ReceiptFacts record={recent.record}/>
    {recent.metadata ? <a className="ob-text-link pc-reopen-question" href={recent.metadata.href}>Reopen this question <span aria-hidden="true">↗</span></a> : null}
    {others.length > 0 ? <details className="pc-named-history"><summary>Your other recorded questions <span>{others.length} <b aria-hidden="true">+</b></span></summary><ol>{others.slice(0, limit).map(item => <li key={item.record.id}>
      <div className="pc-history-question"><span>{LEARNING_TOPICS.find(topic => topic.id === item.record.topic)?.label ?? 'Practice'}</span><h3>{item.metadata ? <a href={item.metadata.href}>{item.metadata.title} <span aria-hidden="true">↗</span></a> : <>Question from another edition <code>{item.record.id}</code></>}</h3></div>
      <ReceiptFacts record={item.record}/>
    </li>)}</ol>{others.length > 6 ? <button className="ob-text-link pc-history-more" onClick={() => setLimit(value => value >= others.length ? 6 : value + 6)}>{limit >= others.length ? 'Show fewer questions' : `Show ${Math.min(6, others.length - limit)} more questions`}</button> : null}</details> : null}
    <p className="pc-receipt-limit">This keeps first-prediction evidence and totals. It does not save every answer or the experiment’s settings.</p>
  </section>;
}

function ReceiptExplanation({ id, distinction, onReveal }: { id:string; distinction:string; onReveal?: (id:string) => void }) {
  const [open,setOpen]=useState(false);
  return <div className="pc-receipt-explanation">
    <button type="button" className="ob-text-link" aria-expanded={open} onClick={()=>{if(!open)onReveal?.(id);setOpen(value=>!value);}}>{open?'Hide the saved explanation':'Open the saved explanation'} <span aria-hidden="true">{open?'−':'+'}</span></button>
    {open?<><p className="pc-receipt-distinction">{distinction}</p><small>Explanation opened. Another answer in this tab session is practice, not a delayed retest.</small></>:null}
  </div>;
}
