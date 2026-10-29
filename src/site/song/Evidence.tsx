import type { Song } from '../../content/catalog.ts';
import { exhibitsForSong } from '../../observatory/copy/backstage.ts';
import { ARGUMENT_CLAIMS } from '../../observatory/content.ts';
import { getStudy } from '../../observatory/research/index.ts';
import type { ResearchStudy } from '../../observatory/research/types.ts';
import { SONG_PAGE, STUDY_LINES } from '../copy/song-page.ts';
import { SONG_RESEARCH_CONTEXT } from '../ResearchCompanion.tsx';
import { Out } from './icons.tsx';

const T = SONG_PAGE.evidence;

/** the authors' online notes for the song's chapter (the intro has its own; Part II shares one; 14 has none) */
function companionUrl(book: string) {
  if (/^Introduction/.test(book)) return 'https://ifanyonebuildsit.com/intro';
  const n = Number(/Ch\. (\d+)/.exec(book)?.[1] ?? NaN);
  if (!Number.isFinite(n) || n >= 14) return 'https://ifanyonebuildsit.com/resources';
  return `https://ifanyonebuildsit.com/${n >= 7 && n <= 9 ? 'ii' : n}`;
}

/** "Ch. 4 · You Don’t Get What You Train For" → "Chapter 4, You Don’t Get What You Train For" */
const chapter = (book: string) => book.replace(/^Ch\. (\d+)–(\d+)/, 'Chapters $1–$2').replace(/^Ch\. /, 'Chapter ').replace(' · ', ', ');

/**
 * The evidence: the song's research context (SONG_RESEARCH_CONTEXT, the Sources panel's data) inline. The book's
 * claim as Backstage weighs it, the song's own hands-on exhibits in Backstage (exhibitsForSong; nine songs have
 * them), then three studies, each said plainly (copy/song-page.ts STUDY_LINES) with what it doesn't show and a way
 * into it in Backstage. Backstage is the same site, so its links carry no "leaving" arrow; the book's site does.
 */
export function Evidence({ song }: { song: Song }) {
  const ctx = SONG_RESEARCH_CONTEXT[song.id];
  if (!ctx) return null;
  const claims = ctx.claimIds.map((id) => ARGUMENT_CLAIMS.find((c) => c.id === id)).filter((c): c is (typeof ARGUMENT_CLAIMS)[number] => !!c);
  // oldest first: the years read as the evidence building up (2023, 2024, 2026), not as a jumble
  const studies = ctx.studyIds.map(getStudy).filter((s): s is ResearchStudy => !!s).sort((a, b) => a.year - b.year);
  const exhibits = exhibitsForSong(song.id);
  return (
    <section className="sp-sec sp-ev" aria-labelledby="sp-ev-title">
      <header className="sp-sec-head">
        <h2 id="sp-ev-title">{T.title}</h2>
        <p>{T.line}</p>
      </header>
      <div className="sp-sec-body">
        <div className="ev-book">
          <p className="ev-k">{T.fromBook}<span>{chapter(song.book)}</span></p>
          {claims.map((c) => (
            <a key={c.id} className="ev-claim" href={`/explore/#/map/${encodeURIComponent(c.id)}`}>
              <span className="ev-claim-t">{c.title}</span>
              <span className="ev-claim-s">{c.summary}</span>
              <span className="ev-go">{T.weigh}</span>
            </a>
          ))}
          {ctx.note && <p className="ev-note">{ctx.note}</p>}
        </div>
        {exhibits.length > 0 && (
          <div className="ev-try">
            <h3 className="ev-k">{T.tryTitle}<span>{T.tryLine}</span></h3>
            <ul className="ev-exhibits">
              {exhibits.map((e) => (
                <li key={e.href}>
                  <a className="ev-exhibit" href={e.href}>
                    <span className="ev-exhibit-t">{e.name}</span>
                    <span className="ev-exhibit-d">{e.doing}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        <ol className="ev-studies" aria-label={T.studies}>
          {studies.map((s) => {
            const plain = STUDY_LINES[s.id];
            return (
              <li key={s.id} className="ev-study">
                <p className="ev-meta">
                  <span>{s.year}</span>
                  <span>{T.kinds[s.evidence] ?? s.evidence}</span>
                  <span className={`ev-signal is-${s.signal}`}>{T.signals[s.signal] ?? s.signal}</span>
                </p>
                <h3 className="ev-title">{s.shortTitle}</h3>
                <p className="ev-finding">{plain?.finding ?? s.takeaway}</p>
                <p className="ev-limit"><span>{T.doesntShow}</span>{plain?.limit ?? s.limitation}</p>
                <a className="ev-go" href={`/explore/#/research/${encodeURIComponent(s.id)}`} aria-label={T.deeperLabel(s.shortTitle)}>{T.deeper}</a>
              </li>
            );
          })}
        </ol>
        <p className="ev-foot">
          {T.caveat}
          <span className="ev-foot-links">
            <a href={companionUrl(song.book)} target="_blank" rel="noopener noreferrer">{T.companion}<Out /></a>
            <a href="/explore/#/research">{T.library}</a>
          </span>
        </p>
      </div>
    </section>
  );
}
