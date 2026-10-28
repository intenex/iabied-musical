import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ACTION_ORDER, ACTIONS, BOOK_SITE, DAWN, LINKS, LIVE_WELL, SUNRISE, type NoteLine } from '../copy/now.ts';
import { SITE } from '../copy/site.ts';
import { TrailerDialog } from '../home/TrailerDialog.tsx';
import { Button, ButtonLink, Sky } from '../kit/parts.tsx';
import { SharePicker } from './SharePicker.tsx';
import { selectText, useCopy } from './share.ts';
import './now.css';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * #/now (also #/act): What Now, the morning after the show. It opens at the homepage's last light
 * ("Where there's life, there's hope."), gives five calm, lawful things that help, each with one concrete next
 * step (a note to copy, a question to copy, a march to sign up for, a song to send, the book), and ends on the
 * book's last line, which rises with the sun as you scroll the last stretch of the page.
 * Words: copy/now.ts. Nothing on this page sends or submits anything.
 */
export function NowPage() {
  const page = useRef<HTMLElement>(null);
  const sunrise = useRef<HTMLElement>(null);
  const [trailerOpen, setTrailerOpen] = useState(false);
  useSunrise(page, sunrise);
  useDeepLink();

  return (
    <main ref={page} className="k-page nw" aria-labelledby="nw-title" style={{ '--dawn': 1 } as CSSProperties}>
      <Sky />

      <header className="nw-dawn">
        <p className="k-kicker">{DAWN.kicker}</p>
        <h1 id="nw-title" className="nw-title">{DAWN.title[0]}<br />{DAWN.title[1]}</h1>
        <p className="nw-deck">{DAWN.deck}</p>
        <p className="nw-ask">{DAWN.ask}</p>
        <nav className="nw-index" aria-label={DAWN.indexLabel}>
          <ol>
            {ACTION_ORDER.map((id, i) => (
              <li key={id}><a href={`#/now/${id}`} onClick={jump(id)}><span aria-hidden="true">{i + 1}</span>{ACTIONS[id].title}</a></li>
            ))}
          </ol>
        </nav>
      </header>

      <section className="nw-five" aria-labelledby="nw-five-title">
        <div className="nw-five-head">
          <h2 id="nw-five-title">{DAWN.indexLabel}</h2>
          <p>{DAWN.notAsked}</p>
        </div>
        <ol className="nw-list">
          <Action n={1} id="write" line={ACTIONS.write.line}>
            <Note />
          </Action>
          <Action n={2} id="vote" line={ACTIONS.vote.line} aside={<Primaries />}>
            <Question />
          </Action>
          <Action n={3} id="march" line={ACTIONS.march.line}>
            <March />
          </Action>
          <Action n={4} id="talk" line={ACTIONS.talk.line} aside={<p className="nw-one">{ACTIONS.talk.oneThing}</p>}>
            <SharePicker onTrailer={() => setTrailerOpen(true)} />
          </Action>
          <Action n={5} id="read" line={ACTIONS.read.line}>
            <Book />
          </Action>
        </ol>
      </section>

      <section className="nw-live" aria-labelledby="nw-live-title">
        <p className="nw-live-ask">{LIVE_WELL.ask}</p>
        <h2 id="nw-live-title" className="nw-live-title">{LIVE_WELL.answer}</h2>
        <p className="nw-live-line">{LIVE_WELL.line}</p>
      </section>

      <section ref={sunrise} className="nw-sunrise" aria-labelledby="nw-last">
        <div className="nw-stage">
          <div className="nw-sky">
            <div className="nw-glow" aria-hidden="true" />
            <div className="nw-words">
              <p className="k-kicker" id="nw-last">{SUNRISE.kicker}</p>
              <p className="nw-lead">{SUNRISE.lead}</p>
            </div>
            <div className="nw-sun">
              <blockquote className="nw-quote">
                <span className="k-sr">{SUNRISE.quoteLabel}</span>
                {SUNRISE.quote.map((l) => <span key={l} aria-hidden="true">{l}</span>)}
              </blockquote>
            </div>
          </div>
          <div className="nw-ground">
            <div className="nw-path" aria-hidden="true" />
            <div className="nw-exits">
              <ButtonLink href={LINKS.finale}>{SUNRISE.finale}</ButtonLink>
              <ButtonLink look="ghost" href={LINKS.again}>{SUNRISE.again}</ButtonLink>
            </div>
            <p className="nw-credit">{SITE.credit}</p>
          </div>
        </div>
      </section>

      {trailerOpen && <TrailerDialog onClose={() => setTrailerOpen(false)} />}
    </main>
  );
}

/** Scroll to an action and put focus on its title. */
function goTo(id: string, smooth: boolean) {
  const el = document.getElementById(`nw-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: smooth && !reducedMotion() ? 'smooth' : 'auto', block: 'start' });
  el.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
}

/** The index links scroll to their action. The address becomes #/now/<action> (a link to that action) without
 * a hashchange, so the router isn't involved; the router reads any #/now/... as this page. */
const jump = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  history.replaceState(history.state, '', `#/now/${id}`);
  goTo(id, true);
};

/** #/now/<action> opens the page at that action. */
function useDeepLink() {
  useEffect(() => {
    const id = location.hash.replace(/^#\/?/, '').split('/')[1];
    // after the fonts settle, so the page's heights are final
    if (id && (ACTION_ORDER as readonly string[]).includes(id)) void document.fonts.ready.then(() => requestAnimationFrame(() => goTo(id, false)));
  }, []);
}

/** One action: its number, title and why on the left (sticky on wide screens), its tool on the right. */
function Action({ n, id, line, aside, children }: { n: number; id: keyof typeof ACTIONS; line: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <li id={`nw-${id}`} className={`nw-act nw-act-${id}`}>
      <div className="nw-act-head">
        <span className="nw-n" aria-hidden="true">{n}</span>
        <h3 tabIndex={-1}>{ACTIONS[id].title}</h3>
        <p className="nw-line">{line}</p>
        {aside}
      </div>
      <div className="nw-tool">{children}</div>
    </li>
  );
}

const fills = (l: NoteLine) => l.map((p) => (typeof p === 'string' ? p : `[${p.fill}]`)).join('');
const showFills = (l: NoteLine) => l.map((p, i) => (typeof p === 'string' ? p : <span key={i} className="nw-fill">[{p.fill}]</span>));

/** 1 · the note to a representative: shown as a letter, copied with its [brackets] to fill in. */
function Note() {
  const W = ACTIONS.write;
  const { state, copy } = useCopy();
  const letter = useRef<HTMLDivElement>(null);
  const text = [fills(W.note.greeting), W.note.body.join(' '), fills(W.note.signoff)].join('\n\n');
  return (
    <figure className="nw-note">
      <figcaption className="nw-tool-label">{W.noteLabel}</figcaption>
      <div ref={letter} className="nw-letter">
        <p>{showFills(W.note.greeting)}</p>
        <p>{W.note.body.join(' ')}</p>
        <p className="nw-sign">{showFills(W.note.signoff)}</p>
      </div>
      <div className="nw-tool-actions">
        <Button onClick={async () => { if (!(await copy(text))) selectText(letter.current); }}>
          <CopyIcon />{W.copy}
        </Button>
        <p className="nw-status" role="status" aria-live="polite">{state === 'copied' ? W.copied : state === 'failed' ? W.failed : ''}</p>
      </div>
      <p className="nw-small">
        {W.help} <a href={BOOK_SITE.act} target="_blank" rel="noreferrer">{BOOK_SITE.actLabel}<span aria-hidden="true"> ↗</span><span className="k-sr"> {BOOK_SITE.newTab}</span></a>
      </p>
      <p className="nw-small nw-faint">{W.nothingSent}</p>
    </figure>
  );
}

/** 2 · one question to ask every candidate, to copy. */
function Question() {
  const V = ACTIONS.vote;
  const { state, copy } = useCopy();
  const q = useRef<HTMLQuoteElement>(null);
  return (
    <figure className="nw-question">
      <figcaption className="nw-tool-label">{V.questionLabel}</figcaption>
      <blockquote ref={q} className="nw-q">{V.question}</blockquote>
      <div className="nw-tool-actions">
        <Button look="ghost" onClick={async () => { if (!(await copy(V.question))) selectText(q.current); }}>
          <CopyIcon />{V.copy}
        </Button>
        <p className="nw-status" role="status" aria-live="polite">{state === 'copied' ? V.copied : state === 'failed' ? V.failed : ''}</p>
      </div>
    </figure>
  );
}

/** 2 · the book's advice on primaries, labelled as advice for elections like the US's. */
function Primaries() {
  const V = ACTIONS.vote;
  return (
    <aside className="nw-where" aria-label={V.primaryLabel}>
      <p className="nw-where-label">{V.primaryLabel}</p>
      <p>{V.primary}</p>
    </aside>
  );
}

/** 3 · never violence, then the march that only happens at critical mass. */
function March() {
  const M = ACTIONS.march;
  return (
    <div className="nw-march">
      <p className="nw-never">{M.never}</p>
      <p className="nw-never-line">{M.neverLine}</p>
      <div className="nw-tool-actions">
        <ButtonLink href={BOOK_SITE.march} target="_blank" rel="noreferrer">{M.signUp}<span aria-hidden="true">↗</span><span className="k-sr"> {BOOK_SITE.newTab}</span></ButtonLink>
      </div>
      <p className="nw-small">{M.signUpLine}</p>
    </div>
  );
}

/** 5 · the book's site, as a large button. */
function Book() {
  const R = ACTIONS.read;
  return (
    <div className="nw-book">
      <p className="nw-book-title"><cite>{R.bookTitle}</cite></p>
      <a className="k-btn k-btn-primary nw-book-btn" href={BOOK_SITE.home} target="_blank" rel="noreferrer">
        {R.button}<span aria-hidden="true">↗</span><span className="k-sr"> {BOOK_SITE.newTab}</span>
      </a>
    </div>
  );
}

const CopyIcon = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
    <rect x="6.5" y="6.5" width="10" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    <path d="M13.5 4.5v-.5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 4v7A1.5 1.5 0 0 0 5 12.5h.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

/**
 * The light. --morning (0..1) lifts the night as you read down to the sunrise; then the last section, taller
 * than the screen, pins its stage while you scroll it, and --rise (0..1) carries the sun, with the book's last
 * line on it, up over the horizon. Reduced motion: the morning is up and the sun has risen.
 */
function useSunrise(page: React.RefObject<HTMLElement | null>, end: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = page.current, sec = end.current;
    if (!el || !sec) return;
    if (reducedMotion()) { el.style.setProperty('--rise', '1'); el.style.setProperty('--morning', '1'); return; }
    let raf = 0;
    const update = () => {
      raf = 0;
      const morning = Math.min(1, Math.max(0, el.scrollTop / Math.max(1, sec.offsetTop)));
      el.style.setProperty('--morning', Math.pow(morning, 1.4).toFixed(4));
      const run = sec.offsetHeight - el.clientHeight; // the pinned stretch
      const into = el.scrollTop - sec.offsetTop; // how far past the stage's pin point
      const p = run > 0 ? Math.min(1, Math.max(0, into / run)) : el.scrollTop >= sec.offsetTop ? 1 : 0;
      const eased = 1 - Math.pow(1 - p, 2.2);
      el.style.setProperty('--rise', eased.toFixed(4));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    el.addEventListener('scroll', on, { passive: true });
    addEventListener('resize', on);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('scroll', on); removeEventListener('resize', on); };
  }, [page, end]);
}
