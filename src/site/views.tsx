import { useEffect, useMemo, useRef, useState } from 'react';
import { ACTS, DOUBTS, SONGS, songById, nextInShow, type Song } from '../content/catalog.ts';
import { FilmPlayer, Player, type PlayerHandle, type PlayerState } from './Player.tsx';
import { dragSeek } from './drag-seek.ts';
import { LangSwitch, useLyricLang, useLyricTitle } from './LangSwitch.tsx';
import { cleanFilm } from '../i18n/films.ts';
import { Talk } from './Talk.tsx';
import { go, markWatched, useWatched } from './state.ts';

const lyricFiles = import.meta.glob('/songs/*/lyrics.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

async function lyricsFor(song: Song): Promise<string> {
  const key = Object.keys(lyricFiles).find((k) => k.includes(`/${String(song.n).padStart(2, '0')}-`));
  if (!key) return '';
  const md = await lyricFiles[key]();
  const m = md.match(/\*\*Lyrics\*\*\n```\n([\s\S]*?)\n```/);
  return m ? m[1] : '';
}

// ---------------------------------------------------------------------------
export function Curtain() {
  const title = ['If anyone', 'builds it,', 'everyone', 'dies'];
  let k = 0;
  return (
    <div className="curtain">
      <div className="curtain-inner">
        <div className="kicker">The Interactive Musical · 19 songs · 3 acts</div>
        <h1 className="title">
          {title.map((ln, li) => (
            <span className="ln" key={li}>
              {ln.split('').map((ch, i) => (
                <span className="ch" key={i} style={{ animationDelay: `${0.25 + (k++) * 0.035}s` }}>
                  {ch === ' ' ? ' ' : ch}
                </span>
              ))}
            </span>
          ))}
        </h1>
        <p className="subtitle">Every argument in the book, set to music. The videos are live code, rendered in your browser. Watch the whole show, or start with the part you don't believe.</p>
        <div className="doors">
          <button className="door primary" onClick={() => go({ view: 'show', mode: 'watch' })}>
            <span className="d-arrow">▶</span>
            <div className="d-k">Door one</div>
            <div className="d-t">Watch the whole show</div>
            <div className="d-s">The songs and the story between them, overture to curtain call</div>
          </button>
          <button className="door" onClick={() => go({ view: 'doubt' })}>
            <span className="d-arrow">?</span>
            <div className="d-k">Door two</div>
            <div className="d-t">Start with your doubt</div>
            <div className="d-s">Tell us what you don’t buy. The show follows you there.</div>
          </button>
        </div>
        <div className="credit">
          Based on <b>If Anyone Builds It, Everyone Dies</b> by Eliezer Yudkowsky &amp; Nate Soares
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
export function DoubtPicker({ onOwn }: { onOwn: (text: string) => void }) {
  const [own, setOwn] = useState('');
  return (
    <div className="doubt">
      <div className="doubt-inner">
        <div className="sheet">
          <div className="form-k">
            <span>Form No. 1 · Intake</span>
            <span>Tick one</span>
          </div>
          <h2>
            Which part don’t you <em>buy?</em>
          </h2>
          <p className="lede">Pick the claim you’re most skeptical of. We’ll start the show exactly there, and after every song you can push back.</p>
          <ul className="doubt-list">
            {DOUBTS.map((d) => (
              <li key={d.id}>
                <button className="doubt-item" onClick={() => go({ view: 'theater', song: d.answers[0], mode: 'branch' })}>
                  <span className="box" />
                  <span>{d.label}</span>
                </button>
              </li>
            ))}
          </ul>
          <form
            className="own"
            onSubmit={(e) => {
              e.preventDefault();
              if (own.trim()) onOwn(own.trim());
            }}
          >
            <div style={{ flex: 1 }}>
              <label htmlFor="own">Or say it in your own words</label>
              <textarea id="own" rows={1} value={own} onChange={(e) => setOwn(e.target.value)} placeholder="“Honestly, I just think it’ll be fine because…”" />
            </div>
            <button className="stampbtn" type="submit">
              Argue with me
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
function Program({ current, onPick }: { current?: string; onPick: (id: string) => void }) {
  const watched = useWatched();
  const acts = Object.keys(ACTS) as (keyof typeof ACTS)[];
  return (
    <div className="program">
      {acts.map((a) => (
        <div key={a}>
          <div className="act-h">{ACTS[a]}</div>
          {SONGS.filter((s) => s.act === a).map((s) => (
            <button key={s.id} className={'pitem' + (s.id === current ? ' cur' : '')} onClick={() => onPick(s.id)}>
              <span className="pn">{String(s.n).padStart(2, '0')}</span>
              <span>
                <span className="pt">
                  {s.title}
                  {s.video && <span className="live">LIVE</span>}
                </span>
                <span className="pl">{s.logline}</span>
              </span>
              <span className={'pw' + (watched.has(s.id) ? ' done' : '')}>{watched.has(s.id) ? '●' : '○'}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function Plate({ song }: { song: Song }) {
  const [lyr, setLyr] = useState('');
  useEffect(() => {
    let on = true;
    lyricsFor(song).then((l) => on && setLyr(l));
    return () => {
      on = false;
    };
  }, [song.id]);
  const body = useMemo(
    () =>
      lyr.split('\n').map((ln, i) =>
        /^\[.*\]$/.test(ln.trim()) ? (
          <span key={i} className="sect">
            {ln.replace(/[[\]]/g, '')}
          </span>
        ) : (
          <span key={i}>
            {ln}
            {'\n'}
          </span>
        ),
      ),
    [lyr],
  );
  return (
    <div className="plate">
      <div className="l">
        <div className="pk">
          Plate {String(song.n).padStart(2, '0')} · {song.book}
        </div>
        <h3>{song.title}</h3>
        <div className="hook">{song.hook}</div>
        <div className="status">IN PRODUCTION</div>
        <div className="claim">
          <b>The claim.</b> {song.claim}
          <br />
          <span style={{ opacity: 0.7 }}>{song.genre} · {song.engines.join(' · ')}</span>
        </div>
      </div>
      <div className="r">{body}</div>
    </div>
  );
}

function fmt(t: number) {
  const m = Math.floor(t / 60);
  return `${m}:${String(Math.floor(t - m * 60)).padStart(2, '0')}`;
}

/** the scrub bar: click or drag to seek; section ticks from the score */
function Scrub({ ps, player }: { ps: PlayerState | null; player: React.RefObject<PlayerHandle | null> }) {
  const pct = ps ? ps.t / ps.duration : 0;
  return (
    <div
      className="scrub"
      onPointerDown={(e) => {
        e.stopPropagation();
        const r = e.currentTarget.getBoundingClientRect();
        dragSeek(e, (x) => player.current?.seek(((x - r.left) / r.width) * (ps?.duration ?? 1)));
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="track" />
      {ps?.sections.map((s, i) => (
        <div key={i} className="sec" style={{ left: `${(s.t0 / ps.duration) * 100}%` }} title={s.label} />
      ))}
      <div className="fill" style={{ width: `${pct * 100}%` }} />
      <div className="head" style={{ left: `${pct * 100}%` }} />
    </div>
  );
}

/**
 * Full screen for the stage (the film plus its own fading controls). Where the
 * browser refuses element full screen (iPhone Safari, embedded webviews), the
 * stage fills the window instead, with the same controls; Esc leaves either.
 */
function useStageFullscreen(stage: React.RefObject<HTMLDivElement | null>) {
  const [real, setReal] = useState(false);
  const [pseudo, setPseudo] = useState(false);
  useEffect(() => {
    const on = () => setReal(!!stage.current && document.fullscreenElement === stage.current);
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPseudo(false);
    };
    document.addEventListener('fullscreenchange', on);
    addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('fullscreenchange', on);
      removeEventListener('keydown', esc);
    };
  }, []);
  const fs = real || pseudo;
  const toggle = () => {
    if (fs) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      setPseudo(false);
    } else if (stage.current?.requestFullscreen) {
      const el = stage.current;
      void el.requestFullscreen().catch(() => setPseudo(true));
      // some webviews resolve the request without going full screen: fill the window instead
      setTimeout(() => {
        if (document.fullscreenElement !== el) setPseudo(true);
      }, 300);
    } else setPseudo(true);
  };
  return { fs, toggle };
}

/** true while the pointer is still (after `ms`), so controls and cursor can fade away */
function useIdle(active: boolean, ms = 2500) {
  const [idle, setIdle] = useState(false);
  const timer = useRef(0);
  const wake = () => {
    setIdle(false);
    clearTimeout(timer.current);
    if (active) timer.current = window.setTimeout(() => setIdle(true), ms);
  };
  useEffect(() => {
    wake();
    return () => clearTimeout(timer.current);
  }, [active]);
  return { idle: active && idle, wake };
}

export function Theater({ songId, mode, seedTalk }: { songId: string; mode: 'show' | 'branch'; seedTalk: { text: string; nonce: number } | null }) {
  const song = songById(songId) ?? SONGS[0];
  const watched = useWatched();
  const player = useRef<PlayerHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [ps, setPs] = useState<PlayerState | null>(null);
  const { fs, toggle: toggleFs } = useStageFullscreen(stage);
  // controls fade while the film plays and the pointer is still; they stay while paused
  const { idle, wake } = useIdle(fs && !!ps?.playing);
  useEffect(() => {
    // keyboard: space or K plays/pauses, F toggles full screen (not while typing)
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!song.video || (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable))) return;
      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        player.current?.toggle();
        wake();
      } else if (e.key === 'f') toggleFs();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [song.video]);
  const [tab, setTab] = useState<'program' | 'talk'>(seedTalk ? 'talk' : 'program');
  const [exits, setExits] = useState(!song.video);
  const [railOpen, setRailOpen] = useState(false);
  const [talkSeed, setTalkSeed] = useState(seedTalk);
  const [ask, setAsk] = useState('');
  // the read-along's language: other languages are drawn live over the song's clean cut (src/i18n/overlay.ts)
  const [lang, setLang] = useLyricLang();
  const clean = useMemo(() => cleanFilm(song), [song.id]);
  const langTitle = useLyricTitle(song.id, lang, !!clean);
  useEffect(() => {
    setExits(!song.video);
    setPs(null);
  }, [song.id]);
  useEffect(() => {
    if (seedTalk) {
      setTalkSeed(seedTalk);
      setTab('talk');
      setRailOpen(true);
    }
  }, [seedTalk?.nonce]);
  const pick = (id: string) => {
    setRailOpen(false);
    go({ view: 'theater', song: id, mode });
  };
  const talk = (text: string) => {
    setTalkSeed({ text, nonce: Date.now() });
    setTab('talk');
    setRailOpen(true);
    setExits(false);
  };
  const next = nextInShow(song.id);
  const ended = () => {
    markWatched(song.id);
    setExits(true);
  };
  useEffect(() => {
    // plates count as seen once opened for a while
    if (!song.video) {
      const t = setTimeout(() => markWatched(song.id), 8000);
      return () => clearTimeout(t);
    }
  }, [song.id]);
  return (
    <div className="theater">
      <div className="stage-wrap">
        <div
          ref={stage}
          className={'stage' + (fs ? ' fs' : '') + (idle ? ' idle' : '')}
          onPointerMove={wake}
          onPointerDown={wake}
        >
          <div
            className="frame"
            onClick={song.video ? () => player.current?.toggle() : undefined}
            onDoubleClick={song.video ? toggleFs : undefined}
          >
            {song.film ? (
              <FilmPlayer ref={player} film={song.film} onState={setPs} onEnded={ended} autoPlay={false} lyrics={{ song: song.id, lang, clean }} />
            ) : song.video ? (
              <Player ref={player} videoId={song.video} onState={setPs} onEnded={ended} autoPlay={false} />
            ) : (
              <Plate song={song} />
            )}
          </div>
          {fs && song.video && (
            <div className="fs-controls" onClick={(e) => e.stopPropagation()}>
              <button className="play" onClick={() => player.current?.toggle()} aria-label="play/pause">
                {ps?.playing ? '❚❚' : '▶'}
              </button>
              <Scrub ps={ps} player={player} />
              <span className="tlabel">
                {fmt(ps?.t ?? 0)} / {fmt(ps?.duration ?? 0)}
              </span>
              {song.film && <LangSwitch value={lang} onChange={setLang} available={!!clean} />}
              <button className="fsbtn" onClick={toggleFs} aria-label="exit full screen" title="Exit full screen (F)">
                ⤡
              </button>
            </div>
          )}
          {exits && (
            <div className="exits">
              <div className="exits-card">
                <button className="x" onClick={() => setExits(false)}>
                  ✕
                </button>
                <h4>
                  Where are you <em>now?</em>
                </h4>
                <div className="exit-row">
                  {song.exits.map((e) => (
                    <button
                      key={e.label}
                      className="exit"
                      onClick={() => {
                        if (e.to === '@act') go({ view: 'act' });
                        else if (e.to === '@constellation') go({ view: 'map' });
                        else if (e.to === '@talk') talk(e.label);
                        else if (e.to === song.id) talk(e.label);
                        else pick(e.to);
                      }}
                    >
                      “{e.label}”
                      <span className="to">
                        {e.to.startsWith('@') ? (e.to === '@act' ? '→ what you can do' : e.to === '@talk' ? '→ talk it through' : '→ the constellation') : e.to === song.id ? '→ talk it through' : `→ No. ${String(songById(e.to)?.n ?? 0).padStart(2, '0')} ${songById(e.to)?.title ?? ''}`}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="exits-foot">
                  <input
                    value={ask}
                    onChange={(e) => setAsk(e.target.value)}
                    placeholder="Or say exactly what doesn’t add up…"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && ask.trim()) {
                        talk(ask.trim());
                        setAsk('');
                      }
                    }}
                  />
                  {next && (
                    <button className="btn primary" onClick={() => pick(next.id)}>
                      Continue the show ▸ No. {String(next.n).padStart(2, '0')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        <div>
          <div className="song-head">
            <span className="n">No. {String(song.n).padStart(2, '0')}</span>
            <span className="t">{song.title}</span>
            {langTitle && (
              <span className="t-lang" lang={lang}>
                {langTitle}
              </span>
            )}
            <span className="b">{song.book}</span>
            <button className="talkback" onClick={() => setExits((x) => !x)}>
              Where are you now?
            </button>
          </div>
          {song.video && (
            <div className="transport">
              <button className="play" onClick={() => player.current?.toggle()} aria-label="play/pause">
                {ps?.playing ? '❚❚' : '▶'}
              </button>
              <Scrub ps={ps} player={player} />
              <span className="tlabel">
                {fmt(ps?.t ?? 0)} / {fmt(ps?.duration ?? 0)}
              </span>
              {song.film && <LangSwitch value={lang} onChange={setLang} available={!!clean} />}
              <button className="fsbtn" onClick={toggleFs} aria-label="full screen" title="Full screen (F)">
                ⤢
              </button>
            </div>
          )}
          <div className="mobile-tabs">
            <button className="btn" onClick={() => { setTab('program'); setRailOpen(true); }}>Program</button>
            <button className="btn primary" onClick={() => { setTab('talk'); setRailOpen(true); }}>Talk back</button>
          </div>
        </div>
      </div>
      <aside className={'rail' + (railOpen ? ' open' : '')}>
        <div className="tabs">
          <button className={tab === 'program' ? 'on' : ''} onClick={() => setTab('program')}>
            The program
          </button>
          <button className={tab === 'talk' ? 'on' : ''} onClick={() => setTab('talk')}>
            Talk back
          </button>
          <button className="mobile-close" style={{ display: railOpen ? undefined : 'none', padding: '0 14px' }} onClick={() => setRailOpen(false)}>
            ✕
          </button>
        </div>
        <div className="rail-body" style={{ display: tab === 'program' ? 'block' : 'none' }}>
          <Program current={song.id} onPick={pick} />
        </div>
        <div className="rail-body" style={{ display: tab === 'talk' ? 'flex' : 'none', flexDirection: 'column' }}>
          <Talk songId={song.id} watched={[...watched]} seed={talkSeed} onPlay={pick} />
        </div>
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------------------
export function Constellation() {
  const cv = useRef<HTMLCanvasElement>(null);
  const watched = useWatched();
  const [tip, setTip] = useState<{ x: number; y: number; s: Song } | null>(null);
  const pos = useRef<{ s: Song; x: number; y: number }[]>([]);
  useEffect(() => {
    const c = cv.current!;
    const ctx = c.getContext('2d')!;
    let raf = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dpr = Math.min(2, devicePixelRatio);
      const W = c.clientWidth;
      const H = c.clientHeight;
      if (c.width !== W * dpr) {
        c.width = W * dpr;
        c.height = H * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const t = now / 1000;
      const cx = W / 2;
      const cy = H / 2 + 10;
      const R = Math.min(W, H) * 0.4;
      // a spiral: the argument winds inward toward the finale
      // walk an Archimedean-ish spiral at constant arc spacing so the inner
      // turns don't crowd: the argument winds inward to the finale
      const aspect = W > H ? Math.min(1.6, W / H) : 1;
      const pts: { a: number; r: number }[] = [];
      let a = -Math.PI / 2;
      const r0 = R;
      const r1 = R * 0.26;
      const total = SONGS.length - 1;
      for (let i = 0; i <= total; i++) {
        const u = i / total;
        const r = r0 + (r1 - r0) * Math.pow(u, 0.85);
        pts.push({ a, r });
        a += (R * 0.62) / Math.max(r, R * 0.3) * 0.52;
      }
      pos.current = SONGS.map((s, i) => {
        const p = pts[i];
        const ang = p.a + t * 0.015;
        return { s, x: cx + Math.cos(ang) * p.r * aspect, y: cy + Math.sin(ang) * p.r };
      });
      // threads
      for (const p of pos.current) {
        for (const d of p.s.dependsOn) {
          const q = pos.current.find((x) => x.s.id === d);
          if (!q) continue;
          const lit = watched.has(p.s.id) && watched.has(d);
          ctx.strokeStyle = lit ? 'rgba(61,123,255,0.8)' : 'rgba(231,226,213,0.14)';
          ctx.lineWidth = lit ? 1.6 : 1;
          ctx.beginPath();
          ctx.moveTo(q.x, q.y);
          const mx = (p.x + q.x) / 2 + (q.y - p.y) * 0.15;
          const my = (p.y + q.y) / 2 - (q.x - p.x) * 0.15;
          ctx.quadraticCurveTo(mx, my, p.x, p.y);
          ctx.stroke();
        }
      }
      // stars
      for (const p of pos.current) {
        const on = watched.has(p.s.id);
        const r = on ? 7 : 4;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * (on ? 6 : 3));
        g.addColorStop(0, on ? 'rgba(207,224,255,1)' : 'rgba(231,226,213,0.8)');
        g.addColorStop(0.25, on ? 'rgba(61,123,255,0.7)' : 'rgba(231,226,213,0.15)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * (on ? 6 : 3), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = on ? '#cfe0ff' : 'rgba(231,226,213,0.75)';
        ctx.font = '400 11px "Martian Mono"';
        ctx.textAlign = 'center';
        ctx.fillText(String(p.s.n).padStart(2, '0'), p.x, p.y - 14);
        if (W > 700) {
          ctx.font = 'italic 300 14px "Fraunces"';
          ctx.fillStyle = on ? '#e7e2d5' : 'rgba(231,226,213,0.45)';
          ctx.fillText(p.s.title, p.x, p.y + 24);
        }
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [watched]);
  const hit = (e: { clientX: number; clientY: number }) => {
    const r = cv.current!.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const p = pos.current.find((q) => Math.hypot(q.x - x, q.y - y) < 22);
    return p ? { ...p } : null;
  };
  return (
    <div className="map">
      <canvas
        ref={cv}
        onPointerMove={(e) => {
          const p = hit(e);
          setTip(p ? { x: p.x, y: p.y, s: p.s } : null);
          (e.currentTarget as HTMLCanvasElement).style.cursor = p ? 'pointer' : 'default';
        }}
        onClick={(e) => {
          const p = hit(e);
          if (p) go({ view: 'theater', song: p.s.id, mode: 'branch' });
        }}
      />
      {tip && (
        <div className="tip" style={{ left: tip.x, top: tip.y }}>
          <div className="tn">No. {String(tip.s.n).padStart(2, '0')} · {tip.s.book}</div>
          <div className="tt">{tip.s.title}</div>
          <div className="tc">{tip.s.claim}</div>
        </div>
      )}
      <div className="legend">
        ● examined · ○ still dark
        <br />
        threads = what each claim builds on
        <br />
        {watched.size} / {SONGS.length} examined
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
export function ActPage() {
  return (
    <div className="actpage">
      <div className="sheet">
        <div className="form-k" style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '.16em', color: 'var(--graphite)', textTransform: 'uppercase' }}>
          After the curtain
        </div>
        <h2>If you believe even a quarter of it, here’s what helps.</h2>
        <p style={{ fontFamily: 'var(--serif)', fontSize: 19, color: 'var(--ink-soft)', lineHeight: 1.5 }}>
          The book asks for one thing: an international agreement that stops the race to superintelligence, verified the way we verify nuclear treaties. It doesn’t take a miracle, just enough people saying so out loud.
        </p>
        <ol>
          <li>
            <div>
              <b>Tell your representatives</b>
              <p>A short, calm note saying you’d support an international treaty halting frontier AI escalation. Officials have said privately they see the danger but fear sounding strange. Your note makes it less strange.</p>
            </div>
          </li>
          <li>
            <div>
              <b>Vote with it in mind, especially in primaries</b>
              <p>Primaries are where a single issue can move a candidate.</p>
            </div>
          </li>
          <li>
            <div>
              <b>Show up, lawfully</b>
              <p>Large, peaceful marches make it easier for leaders to act. The authors are explicit: never violence. It backfires and hurts the cause.</p>
            </div>
          </li>
          <li>
            <div>
              <b>Talk about it</b>
              <p>Share a song with one person who’d disagree. Wouldn’t it be silly if nearly everyone wanted to live but each thought they were alone?</p>
            </div>
          </li>
          <li>
            <div>
              <b>Read the book</b>
              <p>
                <a href="https://ifanyonebuildsit.com" target="_blank" rel="noreferrer">
                  IfAnyoneBuildsIt.com
                </a>{' '}
                has the full argument, the online supplements, and resources for taking action.
              </p>
            </div>
          </li>
        </ol>
        <div className="prayer">“May we be wrong, and shamed for how incredibly wrong we were… But we will not put our last faith and hope in doing nothing. Rise to the occasion, humanity, and win.” (from the book’s closing words)</div>
      </div>
    </div>
  );
}
