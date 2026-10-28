import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ARGUMENT, DOUBTS, GROUPS, type DoubtId } from '../copy/argument.ts';
import { useScrollDawn } from '../kit/page.ts';
import { ButtonLink, PlayIcon, Sky } from '../kit/parts.tsx';
import { SongTile } from '../kit/SongTile.tsx';
import { decodePart, useWatched } from '../state.ts';
import { cardId, chipId, isDoubt, sectionDomId, sectionOfDoubt, sectionOfSlug, THREAD, THREAD_SONGS, type Section } from './data.ts';
import { Chain } from './Chain.tsx';
import { DoubtCard } from './DoubtCard.tsx';
import { Thread } from './Thread.tsx';
import './argument.css';

const T = ARGUMENT.thread;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** the catalog's dependsOn links between songs on the thread, as [from, to] */
const LINKS: [string, string][] = THREAD_SONGS.flatMap((s) => s.dependsOn.map((d): [string, string] => [d, s.id]));

/**
 * The Argument (#/argument; #/doubt and #/map land here too). At the top, "Which part don't you buy?": the
 * eighteen doubts in five kinds, and a box that takes a doubt in your own words to the guide. Below, the
 * argument as one golden thread: the claim, then the six steps (the homepage's six ideas), each with its
 * songs on the thread, its "Don't buy it?" doubts and their answers. Picking a doubt anywhere opens its
 * answer in place. `focus` is a doubt id (#/argument/<id>) or 'map' (#/map). Words: copy/argument.ts.
 */
export function ArgumentPage({ focus, onOwn }: { focus?: string; onOwn: (text: string) => void }) {
  const page = useRef<HTMLElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const headings = useRef(new Map<DoubtId, HTMLHeadingElement | null>());
  const [reduced] = useState(reducedMotion);
  const [open, setOpen] = useState<DoubtId | null>(isDoubt(focus) ? focus : null);
  /** a doubt just picked in the cloud or arriving by link, to bring into view once its card is open */
  const [arrival, setArrival] = useState<DoubtId | null>(null);
  /** the step the doubt under the pointer (or focus) pushes back on, lit on the chain */
  const [hot, setHot] = useState<string | null>(null);
  /** a question put in the guide's box by a link (#/argument/ask/<question>) */
  const [preset, setPreset] = useState<{ text: string; nonce: number } | null>(null);
  const watched = useWatched();
  useScrollDawn(page, 0.02, 1);

  const seen = useMemo(() => THREAD_SONGS.filter((s) => watched.has(s.id)), [watched]);

  /** scroll within the page to a y (in page coordinates), under the header */
  const scrollTo = (el: Element, pad = 24) => {
    const sc = page.current;
    if (!sc) return;
    const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--k-head')) || 56;
    const top = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - head - pad;
    sc.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' });
  };

  // a doubt picked in the cloud or arriving by link: open it, bring its answer into view, move focus to it
  useLayoutEffect(() => {
    if (!arrival) return;
    const id = arrival;
    const step = document.getElementById(sectionDomId(sectionOfDoubt(id)?.id ?? ''));
    const card = document.getElementById(cardId(id));
    if (!step || !card) return;
    const sc = page.current!;
    // start at the step's sentence when its answer begins in the top half of the screen from there (the
    // reader sees where they are); on a phone that's rarely so, so start at the step's doubts
    const line = step.querySelector('.ag-step-line') ?? step;
    const near = card.getBoundingClientRect().top - line.getBoundingClientRect().top < sc.clientHeight * 0.5;
    scrollTo(near ? step : (step.querySelector('.ag-dont') ?? card), near ? 24 : 12);
    headings.current.get(id)?.focus({ preventScroll: true });
    setArrival(null);
  }, [arrival]);

  // deep links: #/argument/<doubt> opens it; #/argument/<step> (or step-<n>, or claim) goes to that step;
  // #/argument/ask/<question> puts the question in the guide's box; #/map goes to the thread; #/argument (say,
  // from the header while already here) goes back to the top. On arrival from `focus`, then on every hash change
  // while on the page.
  const land = (target: string | undefined) => {
    const step = target ? sectionOfSlug(target) : undefined;
    if (isDoubt(target)) { setOpen(target); setArrival(target); }
    else if (step) requestAnimationFrame(() => goStep(step.id));
    else if (target?.startsWith('ask/')) setPreset({ text: target.slice(4), nonce: Date.now() });
    else if (target === 'map') {
      const t = document.getElementById('ag-thread');
      if (t) requestAnimationFrame(() => scrollTo(t, 8));
    }
    else { setOpen(null); page.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); }
  };
  useEffect(() => {
    if (focus) land(focus);
    const on = () => {
      const [view, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
      if (view === 'map') land('map');
      else if (view === 'argument' || view === 'doubt') land(rest.length && rest[0] ? rest.map(decodePart).join('/') : undefined);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  // keep the address shareable: #/argument/<doubt> while one is open (no new history entry)
  const remember = (id: DoubtId | null) => {
    const h = id ? `#/argument/${id}` : '#/argument';
    if (location.hash !== h) history.replaceState(history.state, '', h);
  };
  const pick = (id: DoubtId) => { setOpen(id); remember(id); setArrival(id); };
  const toggle = (id: DoubtId) => {
    const next = open === id ? null : id;
    setOpen(next);
    remember(next);
    if (next) requestAnimationFrame(() => {
      const card = document.getElementById(cardId(next));
      card?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    });
  };
  /** the chain's links: to a step, its sentence focused for keyboard and screen-reader users */
  const goStep = (sectionId: string) => {
    const step = document.getElementById(sectionDomId(sectionId));
    if (!step) return;
    scrollTo(step, 24);
    step.querySelector<HTMLElement>('.ag-step-line')?.focus({ preventScroll: true });
  };
  const heat = (id: DoubtId | null) => setHot(id ? sectionOfDoubt(id)?.id ?? null : null);
  const close = (id: DoubtId) => {
    setOpen(null);
    remember(null);
    document.getElementById(chipId(id))?.focus({ preventScroll: true });
  };

  return (
    <main ref={page} className={`k-page ag${reduced ? ' ag-still' : ''}`} aria-labelledby="ag-title">
      <Sky />

      <header className="ag-open">
        <h1 id="ag-title" className="ag-title" aria-label={`${ARGUMENT.title.lead} ${ARGUMENT.title.em}`}>
          <span aria-hidden="true">
            {ARGUMENT.title.lead.split(' ').map((w, i) => <span key={i} className="ag-w" style={{ '--i': i } as CSSProperties}>{w} </span>)}
            <em className="ag-w" style={{ '--i': ARGUMENT.title.lead.split(' ').length + 0.4 } as CSSProperties}>{ARGUMENT.title.em}</em>
          </span>
        </h1>
        <p className="ag-lede">{ARGUMENT.lede}</p>
        <Chain hot={hot} watched={watched} onGo={goStep} />

        <div className="ag-cloud" role="group" aria-label={ARGUMENT.cloudLabel}>
          {GROUPS.map((g, gi) => (
            <section key={g.id} className="ag-group" aria-labelledby={`ag-group-${g.id}`} style={{ '--g': gi } as CSSProperties}>
              <h2 id={`ag-group-${g.id}`} className="ag-group-label">{g.label}</h2>
              <ul className="ag-chips">
                {g.doubts.map((id) => (
                  <li key={id}>
                    <button type="button" className={`ag-chip${open === id ? ' is-open' : ''}`} onClick={() => pick(id)}
                      onMouseEnter={() => heat(id)} onMouseLeave={() => heat(null)} onFocus={() => heat(id)} onBlur={() => heat(null)}>
                      <StepMark id={id} />“{DOUBTS[id].label}”
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <OwnWords onOwn={onOwn} preset={preset} onPreset={(el) => scrollTo(el, 40)} />
      </header>

      <section id="ag-thread" className="ag-thread" aria-labelledby="ag-thread-title">
        <header className="ag-thread-head">
          <h2 id="ag-thread-title" tabIndex={-1}>{T.title}</h2>
          <p>{T.lede}</p>
          <p className="ag-seen">
            <span className={`ag-seen-dot${seen.length ? ' is-seen' : ''}`} aria-hidden="true" />
            {T.seen(seen.length, THREAD_SONGS.length)}
            {seen.length > 0 && seen.length < THREAD_SONGS.length && <span className="k-sr"> {T.seenList(seen.map((s) => s.title))}</span>}
          </p>
        </header>
        <div ref={map} className="ag-map">
          <Thread map={map} scroller={page} watched={watched} links={LINKS} reduced={reduced} />
          {THREAD.map((s) => (
            <Step key={s.id} section={s} open={open} onToggle={toggle} onClose={close}
              headingRef={(id, el) => headings.current.set(id, el)} />
          ))}
          <div className="ag-end">
            <span className="ag-marker ag-marker-end" data-thread="end" aria-hidden="true"><span className="ag-sun" /></span>
            <div className="ag-end-body">
              <h2 className="ag-end-title">{ARGUMENT.end.title}</h2>
              <p className="ag-end-line">{ARGUMENT.end.line}</p>
              <div className="ag-end-actions">
                <ButtonLink href="#/now">{ARGUMENT.end.now}</ButtonLink>
                <ButtonLink look="ghost" href="#/show"><PlayIcon />{ARGUMENT.end.show}</ButtonLink>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

/** On a doubt in the cloud: the step it pushes back on, as on the chain (a dot for the claim). */
function StepMark({ id }: { id: DoubtId }) {
  const n = sectionOfDoubt(id)?.n;
  return <span className="ag-chip-step" aria-hidden="true">{n ?? <i />}</span>;
}

/** One section of the thread: its marker on the spine, its sentence, its doubts and answers, and its songs. */
function Step({ section: s, open, onToggle, onClose, headingRef }: {
  section: Section;
  open: DoubtId | null;
  onToggle: (id: DoubtId) => void;
  onClose: (id: DoubtId) => void;
  headingRef: (id: DoubtId, el: HTMLHeadingElement | null) => void;
}) {
  const label = `ag-dont-${s.id}`;
  return (
    <section id={sectionDomId(s.id)} className={`ag-step${s.n ? '' : ' ag-step-claim'}`} aria-labelledby={`ag-line-${s.id}`}>
      <span className="ag-marker" data-thread="step" aria-hidden="true">
        {s.n ? <span className="ag-marker-n">{s.n}</span> : <span className="ag-marker-dot" />}
      </span>
      <div className="ag-step-head">
        {s.label && <p className="k-kicker ag-step-kicker">{s.label}</p>}
        <h3 id={`ag-line-${s.id}`} className="ag-step-line" tabIndex={-1}>
          {s.n && <span className="k-sr">{T.step(s.n)}: </span>}
          {s.line}
        </h3>
        <p className="ag-step-gloss">{s.gloss}</p>
        <div className="ag-dont">
          <p id={label} className="ag-dont-label">{ARGUMENT.dontBuy}</p>
          <ul className="ag-chips ag-chips-step" aria-labelledby={label}>
            {s.doubts.map((id) => (
              <li key={id}>
                <button type="button" id={chipId(id)} className={`ag-chip${open === id ? ' is-open' : ''}`}
                  aria-expanded={open === id} aria-controls={cardId(id)} onClick={() => onToggle(id)}>
                  “{DOUBTS[id].label}”
                </button>
              </li>
            ))}
          </ul>
          {s.doubts.map((id) => <DoubtCard key={id} id={id} open={open === id} onClose={() => onClose(id)} ref={(el) => headingRef(id, el)} />)}
        </div>
      </div>
      <ol className="ag-songs" start={s.songs[0]?.n} aria-label={`${T.songs}: ${s.songs.map((x) => x.title).join(', ')}`} data-songs={s.songs.map((x) => x.id).join(' ')}>
        {s.songs.map((song) => <SongTile key={song.id} song={song} />)}
      </ol>
    </section>
  );
}

/** "Or say it in your own words": the doubt goes to the guide, which answers on a song's page. A link can put a
 * question in the box (`preset`); the visitor still sends it. */
function OwnWords({ onOwn, preset, onPreset }: {
  onOwn: (text: string) => void;
  preset: { text: string; nonce: number } | null;
  onPreset: (el: HTMLElement) => void;
}) {
  const [text, setText] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!preset || !el) return;
    setText(preset.text.slice(0, 600));
    onPreset(el.closest('form') ?? el);
    el.focus({ preventScroll: true });
  }, [preset?.nonce]);
  const O = ARGUMENT.own;
  const send = () => { const t = text.trim(); if (t) onOwn(t); };
  // grow with what's typed (before paint, so it never flashes at the wrong height)
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);
  return (
    <form className="ag-own" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <label htmlFor="ag-own-text" className="ag-own-label">{O.label}</label>
      <div className="ag-own-row">
        <textarea id="ag-own-text" ref={box} rows={1} value={text} placeholder={O.placeholder} aria-describedby="ag-own-note"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button type="submit" className="k-btn k-btn-primary k-btn-small ag-own-send" disabled={!text.trim()}>{O.button}</button>
      </div>
      <p id="ag-own-note" className="ag-own-note">{O.note}</p>
    </form>
  );
}
