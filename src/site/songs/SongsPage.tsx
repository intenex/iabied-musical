import { useEffect, useRef, useState } from 'react';
import { SONGS } from '../../content/catalog.ts';
import { SITE } from '../copy/site.ts';
import { IDEA_FILTERS, SONGS_PAGE } from '../copy/songs-index.ts';
import { ACT_COPY, ACTS_IN_ORDER } from '../home/programme.ts';
import { INTERMISSION_CLOCK, SCENES, songClock, SHOW_MINUTES } from '../kit/night.ts';
import { useScrollDawn } from '../kit/page.ts';
import { ButtonLink, PlayIcon, Sky } from '../kit/parts.tsx';
import { SongTile } from '../kit/SongTile.tsx';
import { pathParts, rememberRoute, useWatched } from '../state.ts';
import { RunningOrder } from './RunningOrder.tsx';
import './songs.css';

const P = SONGS_PAGE;
const ALL = -1;

/** the step named in the address, /songs/<slug>, or ALL */
function stepFromPath(): number {
  if (!location.pathname.startsWith('/songs')) return ALL;
  const slug = pathParts()[0];
  return slug ? IDEA_FILTERS.findIndex((f) => f.slug === slug) : ALL;
}

/**
 * /songs: the programme as its own page. Every song as a live tile, by act, each act with its hours of the
 * night, the sky warming from midnight to dawn as you scroll. A filter picks one step of the argument (the six
 * ideas) and shows only the songs that make it; songs this visitor has watched carry an amber "Seen" mark.
 * The filter is a radio group (Tab in, arrows choose) and its step is kept in the address, /songs/<slug>.
 * Words: copy/songs-index.ts, home/programme.ts, the catalog.
 */
export function SongsPage() {
  const page = useRef<HTMLElement>(null);
  useScrollDawn(page, 0.02, 1);
  const watched = useWatched();
  const [step, setStep] = useState(stepFromPath);
  useEffect(() => {
    const on = () => setStep(stepFromPath());
    addEventListener('routechange', on);
    return () => removeEventListener('routechange', on);
  }, []);
  const pick = (i: number) => {
    setStep(i);
    // the address follows in place (no new history entry): /songs/<slug> is a link to this step
    rememberRoute(i === ALL ? { view: 'songs' } : { view: 'songs', step: IDEA_FILTERS[i].slug });
  };

  const only = step === ALL ? null : new Set(IDEA_FILTERS[step].songs);
  const acts = ACTS_IN_ORDER.map(({ act, songs }) => ({ act, songs, shown: only ? songs.filter((s) => only.has(s.id)) : songs }));
  const seen = SONGS.filter((s) => watched.has(s.id)).length;
  const actShown = (a: string) => (acts.find((x) => x.act === a)?.shown.length ?? 0) > 0;

  return (
    <main ref={page} id="main" className="k-page sg" aria-labelledby="sg-title">
      <Sky />
      <div className="sg-cover">
        <header className="sg-head">
          <p className="k-kicker">{P.kicker}</p>
          <h1 id="sg-title" className="k-display sg-title">{P.title}</h1>
          <p className="sg-deck">{P.deck}</p>
          <div className="sg-actions">
            <ButtonLink href="/show"><PlayIcon />{P.watchAll}</ButtonLink>
            <span className="sg-length">{P.length(SHOW_MINUTES)}</span>
          </div>
          {seen > 0 && <p className="sg-seen"><span className="sg-seen-dot" aria-hidden="true" />{P.seenCount(seen, SONGS.length)}{P.seenNote}</p>}
        </header>
        <RunningOrder only={only} watched={watched} />
      </div>

      <section className="sg-filter" aria-labelledby="sg-legend">
        <div className="sg-filter-head">
          <h2 id="sg-legend" className="sg-legend">{P.filterLegend}</h2>
          <p className="sg-hint">{P.filterHint}</p>
        </div>
        <div className="sg-filter-body">
          <div className="sg-chips" role="radiogroup" aria-labelledby="sg-legend">
            <Chip checked={step === ALL} onPick={() => pick(ALL)} label={P.all} />
            {IDEA_FILTERS.map((f, i) => <Chip key={f.slug} n={f.n} checked={step === i} onPick={() => pick(i)} label={f.label} />)}
          </div>
          <div className="sg-step" aria-live="polite">
          {step === ALL ? (
            <p className="sg-step-line sg-step-all">{P.allLine}</p>
          ) : (
            <>
              <p className="sg-step-n">{P.stepLabel(IDEA_FILTERS[step].n)}</p>
              <p className="sg-step-line">{IDEA_FILTERS[step].line}</p>
              <p className="sg-step-count">{P.count(IDEA_FILTERS[step].songs.length)}</p>
            </>
          )}
          </div>
        </div>
      </section>

      {acts.map(({ act, songs, shown }) => {
        if (!shown.length) return null;
        const first = SITE.clock(songClock(songs[0].id)), last = SITE.clock(songClock(songs[songs.length - 1].id));
        return (
          <div key={act} className="sg-act-wrap">
            {act === 'act2' && actShown('act1') && (
              <p className="sg-interval"><span>{P.intermission}</span><span className="sg-interval-clock">{SITE.clock(INTERMISSION_CLOCK)}</span></p>
            )}
            <section className="sg-act" aria-labelledby={`sg-${act}`}>
              <div className="sg-act-head">
                <p className="sg-hours">{first === last ? first : `${first} – ${last}`}</p>
                <h2 id={`sg-${act}`}>{ACT_COPY[act].name}</h2>
                <p>{ACT_COPY[act].line}</p>
              </div>
              <ol className="sg-tiles" start={shown[0].n}>
                {shown.map((s) => (
                  <SongTile key={s.id} song={s} feature={shown.length === 1} seen={watched.has(s.id) ? P.seen : undefined} />
                ))}
              </ol>
            </section>
          </div>
        );
      })}

      <section className="sg-curtain" aria-labelledby="sg-curtain-title">
        <p className="k-kicker">{P.curtainKicker(SITE.clock(SCENES['book-20'].clock))}</p>
        <h2 id="sg-curtain-title">{P.curtainTitle}</h2>
        <p className="sg-curtain-line">{P.curtainLine}</p>
        <div className="sg-curtain-actions">
          <ButtonLink href="/show"><PlayIcon />{P.curtainShow}</ButtonLink>
          <ButtonLink look="ghost" href="/now">{P.curtainNow}</ButtonLink>
        </div>
      </section>
    </main>
  );
}

/** one step of the filter: a radio, drawn as a pill */
function Chip({ n, label, checked, onPick }: { n?: number; label: string; checked: boolean; onPick: () => void }) {
  return (
    <label className="sg-chip">
      <input type="radio" name="sg-step" checked={checked} onChange={onPick} />
      {n !== undefined && <span className="sg-chip-n" aria-hidden="true">{n}</span>}
      <span>{label}</span>
    </label>
  );
}
