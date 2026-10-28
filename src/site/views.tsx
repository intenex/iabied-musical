import { useEffect, useRef, useState } from 'react';
import { DOUBTS, SONGS, type Song } from '../content/catalog.ts';
import { go, useWatched } from './state.ts';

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
