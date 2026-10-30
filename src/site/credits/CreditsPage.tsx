import { useEffect, useRef, type ReactNode } from 'react';
import { BOOK, CODE, CREDITS, DATA, FONTS, LICENSES, MODEL_WORDS, NOTICES, SOUND, TOOLS, type Credit, type LicenseId } from '../copy/credits.ts';
import { SITE } from '../copy/site.ts';
import { scrollToEl, scrollToTop, useScrollDawn } from '../kit/page.ts';
import { Sky } from '../kit/parts.tsx';
import { focusMain, restoringPlace } from '../state.ts';
import { filmsWithModels, sourceGone } from './data.ts';
import './credits.css';

const C = CREDITS;

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">{children}</a>
);

const License = ({ id }: { id: string }) => {
  const l = LICENSES[id as LicenseId];
  return l ? <a className="cr-lic" href={l.url} target="_blank" rel="noreferrer license" title={l.name}>{l.short}</a> : <span className="cr-lic">{id}</span>;
};

/** the licences the page names, in the order of LICENSES */
function licencesUsed(films: ReturnType<typeof filmsWithModels>): LicenseId[] {
  const used = new Set<string>([...SOUND, ...CODE, ...DATA, ...TOOLS, ...FONTS].map((c) => c.license ?? ''));
  for (const f of films) for (const { model } of f.items) { used.add(model.license); if (model.basedOn) used.add(model.basedOn.license); }
  return (Object.keys(LICENSES) as LicenseId[]).filter((id) => used.has(id));
}

/** one credit, set the way a printed programme sets its credits: what it is, a row of dots, who made it */
function Row({ what, who, href, children }: { what: ReactNode; who: ReactNode; href?: string; children?: ReactNode }) {
  return (
    <li className="cr-row">
      <p className="cr-line">
        <span className="cr-what">{what}</span>
        <span className="cr-dots" aria-hidden="true" />
        {/* read aloud as "A tiger, by Amil": the dots carry the "by" for the eye */}
        <span className="k-sr">, {C.films.by} </span>
        <span className="cr-who">{href ? <Out href={href}>{who}</Out> : who}</span>
      </p>
      {children}
    </li>
  );
}

/** "by Eliezer Yudkowsky and Nate Soares", in the language's own order (the names as they are) */
function BookBy() {
  const by = C.book.by(BOOK.authors);
  return <p className="cr-book-by">{by.before}<span>{by.names}</span>{by.after}</p>;
}

function Section({ id, title, lede, children }: { id: string; title: string; lede?: string; children: ReactNode }) {
  return (
    <section id={id} className="cr-sec" aria-labelledby={`${id}-t`}>
      <header className="cr-sec-head">
        <h2 id={`${id}-t`}>{title}</h2>
        {lede && <p>{lede}</p>}
      </header>
      <div className="cr-sec-body">{children}</div>
    </section>
  );
}

const CreditRows = ({ list }: { list: Credit[] }) => (
  <ul className="cr-rows">
    {list.map((c) => (
      <Row key={c.what + c.who} what={c.what} who={c.who} href={c.url}>
        <p className="cr-meta">{c.line}{c.license && <> <License id={c.license} /></>}</p>
      </Row>
    ))}
  </ul>
);

/**
 * /credits: the last page of the programme. Everyone whose work is in the show and the terms they shared it on, set
 * like a printed programme's credits (what, a row of dots, who). The 3D models come from assets/models.json (each
 * entry's `appears`, `changes`, `basedOn`), everything else from copy/credits.ts. The night warms toward first light as
 * you scroll down, as the other pages do; it stops short of the sunrise, which belongs to the show's end.
 */
export function CreditsPage() {
  const page = useRef<HTMLElement>(null);
  useScrollDawn(page, 0.12, 0.62);
  // a deep link (/credits#no-06, #notices) lands on its section once the page is drawn, and again once the fonts
  // have landed (text set in a fallback face is a different height), unless the reader has scrolled by then
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id || restoringPlace()) return;
    const go = () => { const el = document.getElementById(id); if (el) scrollToEl(el, 16, false); };
    let moved = false;
    const quit = () => { moved = true; };
    addEventListener('wheel', quit, { once: true, passive: true });
    addEventListener('touchstart', quit, { once: true, passive: true });
    requestAnimationFrame(go);
    void document.fonts?.ready.then(() => requestAnimationFrame(() => { if (!moved) go(); }));
    return () => { removeEventListener('wheel', quit); removeEventListener('touchstart', quit); };
  }, []);
  const films = filmsWithModels();
  const licences = licencesUsed(films);
  const models = films.reduce((n, f) => n + f.items.length, 0);
  const contents = [
    { s: C.book, n: C.count.book() },
    { s: C.films, n: C.count.films(models, films.length) },
    { s: C.sound, n: C.count.sound(SOUND.length) },
    { s: C.type, n: C.count.type(FONTS.reduce((k, f) => k + f.family.split(' and ').length, 0)) },
    { s: C.code, n: C.count.code(CODE.length + DATA.length) },
    { s: C.tools, n: C.count.tools(TOOLS.length) },
    { s: C.notices, n: C.count.notices(licences.length) },
  ];

  return (
    <main ref={page} id="main" className="k-page cr" aria-labelledby="cr-title">
      <Sky />
      <header className="cr-head">
        <div className="cr-cover">
          <p className="k-kicker">{C.kicker}</p>
          <h1 id="cr-title" className="k-display cr-title">{C.title}</h1>
          <p className="cr-deck">{C.deck}</p>
        </div>
        <nav className="cr-index" aria-label={C.indexLabel}>
          <p className="cr-index-t" aria-hidden="true">{C.indexLabel}</p>
          <ol>
            {contents.map(({ s, n }) => (
              <li key={s.id}>
                <a href={`#${s.id}`}><span className="cr-index-s">{s.title}</span><span className="cr-dots" aria-hidden="true" /><span className="cr-index-n">{n}</span></a>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      <section id={C.book.id} className="cr-book" aria-labelledby="book-t">
        <h2 id="book-t" className="k-sr">{C.book.title}</h2>
        <p className="k-kicker">{C.book.kicker}</p>
        <p className="cr-book-title"><cite>{BOOK.title}</cite></p>
        <p className="cr-book-sub">{BOOK.subtitle}</p>
        <BookBy />
        <p className="cr-book-pub">{BOOK.publisher}, {BOOK.year} · <Out href={BOOK.url}>{C.book.site}</Out></p>
        <p className="cr-book-line">{C.book.line}</p>
      </section>

      <Section id={C.films.id} title={C.films.title} lede={C.films.lede}>
        {films.map(({ song, items }) => {
          const t = C.films.song(song.n, song.title);
          return (
            <div key={song.id} className="cr-film" id={`no-${String(song.n).padStart(2, '0')}`}>
              <h3 className="cr-film-t"><a href={`/song/${song.id}`}><span className="cr-film-n">{t.n}</span> {t.title}</a></h3>
              <ul className="cr-rows">
                {items.map(({ id, model: m, where, k }) => (
                  <Row key={id} what={MODEL_WORDS[id]?.what ?? m.what ?? m.title} who={m.by ?? ''} href={sourceGone(m) ? undefined : m.profile}>
                    <p className="cr-where">{MODEL_WORDS[id]?.where[k] ?? where}</p>
                    <p className="cr-meta">
                      {sourceGone(m) ? <>“{m.title}” <span className="cr-gone">({C.films.sourceGone})</span></> : <Out href={m.url}>“{m.title}”</Out>}
                      {' · '}<License id={m.license} />
                      {m.changes && <> · <span className="cr-changed">{C.films.changed} {MODEL_WORDS[id]?.changes ?? m.changes}</span></>}
                    </p>
                    {m.basedOn && (
                      <p className="cr-meta cr-based">
                        {C.films.basedOn} <Out href={m.basedOn.url}>“{m.basedOn.title}”</Out> {C.films.by} {m.basedOn.by} · <License id={m.basedOn.license} />
                      </p>
                    )}
                  </Row>
                ))}
              </ul>
            </div>
          );
        })}
        <p className="cr-aside">{C.films.cutFrom}</p>
      </Section>

      <Section id={C.sound.id} title={C.sound.title} lede={C.sound.lede}>
        <CreditRows list={SOUND} />
      </Section>

      <Section id={C.type.id} title={C.type.title} lede={C.type.lede}>
        <ul className="cr-rows">
          {FONTS.map((f) => (
            <Row key={f.family} what={<span className="cr-font">{f.family.split(' and ').join(C.type.and)}</span>} who={f.by} href={f.url}>
              <p className="cr-meta">{f.where} · <License id={f.license} /></p>
            </Row>
          ))}
        </ul>
      </Section>

      <Section id={C.code.id} title={C.code.title} lede={C.code.lede}>
        <ul className="cr-rows">
          {CODE.map((l) => (
            <Row key={l.who} what={l.what} who={l.who} href={l.url}>
              <p className="cr-meta">{l.line} © {l.holder} · <License id={l.license} /></p>
            </Row>
          ))}
        </ul>
        <CreditRows list={DATA} />
      </Section>

      <Section id={C.tools.id} title={C.tools.title} lede={C.tools.lede}>
        <CreditRows list={TOOLS} />
      </Section>

      <Section id={C.notices.id} title={C.notices.title} lede={C.notices.lede}>
        <ul className="cr-licences">
          {licences.map((id) => (
            <li key={id}><Out href={LICENSES[id].url}>{LICENSES[id].name}</Out></li>
          ))}
        </ul>
        {NOTICES.map((n) => (
          <details key={n.id} id={`notice-${n.id}`} className="cr-notice">
            <summary>{n.title} <span>{C.notices.full}</span></summary>
            <pre>{n.text}</pre>
          </details>
        ))}
      </Section>

      <footer className="cr-foot">
        <p>{SITE.credit}</p>
        <a href="#main" onClick={(e) => { e.preventDefault(); focusMain(); scrollToTop(); }}>{C.top}</a>
      </footer>
    </main>
  );
}
