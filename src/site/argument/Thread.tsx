import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/**
 * The golden thread: one line down the argument's spine, through every step's marker and every song, from the
 * claim to dawn. It is drawn over the map (SVG, aria-hidden: the page's headings and lists carry the same
 * structure for screen readers), measured from the DOM:
 *   [data-thread="step" | "end"]  a marker on the spine (its centre is a point of the thread)
 *   [data-songs="id id …"] > li   a song tile; its node sits on the spine level with the middle of its film
 * Between songs the line is the catalog's dependsOn link (each song builds on the one before); a link between
 * songs that aren't neighbours on the thread is drawn as an ink arc beside the spine.
 * The gold draws itself down the page as you read (the reading line is READ_AT of the way down the screen);
 * under reduced motion it is simply all there. Songs you've watched are lit amber.
 */
const READ_AT = 0.62;

type Pt = { x: number; y: number };
type SongNode = Pt & { id: string; edge: number };
type Arc = { d: string; from: string; to: string };
type Geo = { w: number; h: number; d: string; songs: SongNode[]; arcs: Arc[]; mobile: boolean };

export function Thread({ map, scroller, watched, links, reduced }: {
  map: RefObject<HTMLDivElement | null>;
  scroller: RefObject<HTMLElement | null>;
  watched: Set<string>;
  /** dependsOn pairs [from, to] between songs on the thread */
  links: [string, string][];
  reduced: boolean;
}) {
  const [geo, setGeo] = useState<Geo | null>(null);
  const gold = useRef<SVGPathElement>(null);
  const glow = useRef<SVGPathElement>(null);
  const needle = useRef<SVGGElement>(null);
  const table = useRef<{ total: number; xs: number[]; ys: number[] } | null>(null);

  // measure the markers and the song films, and lay the line through them (a passive effect: the map's ref,
  // on the parent, is attached after this component's layout effects run)
  useEffect(() => {
    const el = map.current;
    if (!el) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const box = el.getBoundingClientRect();
      const at = (r: DOMRect): Pt => ({ x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top });
      const markers = [...el.querySelectorAll<HTMLElement>('[data-thread]')].map((m) => at(m.getBoundingClientRect()));
      if (markers.length < 2) return;
      const spine = markers[0].x;
      const songs: SongNode[] = [];
      el.querySelectorAll<HTMLElement>('[data-songs]').forEach((ol) => {
        const ids = (ol.dataset.songs ?? '').split(' ');
        [...ol.children].forEach((li, i) => {
          const film = (li.querySelector('.k-tile-film') ?? li).getBoundingClientRect();
          songs.push({ id: ids[i], x: spine, y: film.top + film.height / 2 - box.top, edge: film.left - box.left });
        });
      });
      const pts = [...markers, ...songs].sort((a, b) => a.y - b.y);
      const mobile = box.width < 700;
      const sway = mobile ? 3 : 9;
      let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], dy = b.y - a.y, s = (i % 2 ? 1 : -1) * Math.min(sway, dy * 0.08);
        d += ` C${(a.x + s).toFixed(1)} ${(a.y + dy * 0.42).toFixed(1)} ${(b.x - s).toFixed(1)} ${(b.y - dy * 0.42).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      }
      // a dependsOn link that skips along the thread: an ink arc out beside the spine
      const order = songs.map((s) => s.id);
      const arcs = links
        .filter(([from, to]) => Math.abs(order.indexOf(from) - order.indexOf(to)) > 1)
        .map(([from, to]) => {
          const a = songs.find((s) => s.id === from), b = songs.find((s) => s.id === to);
          if (!a || !b) return null;
          const bow = (mobile ? 14 : 46) + Math.min(60, Math.abs(b.y - a.y) * 0.04);
          return { d: `M${a.x} ${a.y} C${a.x - bow} ${a.y} ${b.x - bow} ${b.y} ${b.x} ${b.y}`, from, to };
        })
        .filter((x): x is Arc => !!x);
      setGeo({ w: box.width, h: box.height, d, songs, arcs, mobile });
    };
    const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(measure); });
    ro.observe(el);
    void document.fonts?.ready.then(() => { if (!raf) raf = requestAnimationFrame(measure); });
    measure();
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, [map, links]);

  // sample the line once per layout, so the scroll can find how far down it the reader is
  useLayoutEffect(() => {
    const p = gold.current;
    if (!p || !geo) return;
    const total = p.getTotalLength();
    const n = Math.max(60, Math.min(1600, Math.round(total / 10)));
    const pts = Array.from({ length: n + 1 }, (_, i) => p.getPointAtLength((i / n) * total));
    table.current = { total, xs: pts.map((q) => q.x), ys: pts.map((q) => q.y) };
    for (const q of [gold.current, glow.current]) q?.style.setProperty('stroke-dasharray', `${total} ${total}`);
  }, [geo]);

  // the gold follows the reader down; markers light as it reaches them
  useEffect(() => {
    const sc = scroller.current, el = map.current;
    if (!sc || !el || !geo) return;
    const markers = [...el.querySelectorAll<HTMLElement>('[data-thread]')];
    let raf = 0;
    const update = () => {
      raf = 0;
      const t = table.current;
      if (!t) return;
      const reading = sc.clientHeight * READ_AT - (el.getBoundingClientRect().top - sc.getBoundingClientRect().top);
      let drawn = t.total, at = t.ys.length - 1;
      if (!reduced) {
        let lo = 0, hi = t.ys.length - 1;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (t.ys[mid] < reading) lo = mid + 1; else hi = mid; }
        at = lo;
        drawn = (lo / (t.ys.length - 1)) * t.total;
      }
      const off = String(t.total - drawn);
      gold.current?.style.setProperty('stroke-dashoffset', off);
      glow.current?.style.setProperty('stroke-dashoffset', off);
      // the needle: the bright point where the thread is being drawn (none when it's all drawn, or not begun)
      const n = needle.current;
      if (n) {
        const live = !reduced && at > 0 && at < t.ys.length - 1;
        n.style.opacity = live ? '1' : '0';
        if (live) n.setAttribute('transform', `translate(${t.xs[at].toFixed(1)} ${t.ys[at].toFixed(1)})`);
      }
      const box = el.getBoundingClientRect();
      for (const m of markers) {
        const r = m.getBoundingClientRect();
        m.classList.toggle('is-lit', reduced || r.top + r.height / 2 - box.top <= reading + 1);
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    sc.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(raf); sc.removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); };
  }, [geo, reduced, map, scroller]);

  if (!geo) return null;
  const r = geo.mobile ? 4.5 : 5.5;
  return (
    <svg className="ag-thread-svg" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ag-gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={geo.h}>
          <stop offset="0" stopColor="#ffcf8a" />
          <stop offset="0.55" stopColor="#ffb35c" />
          <stop offset="1" stopColor="#ffe2b0" />
        </linearGradient>
        <radialGradient id="ag-needle">
          <stop offset="0" stopColor="#fff3dc" stopOpacity="0.95" />
          <stop offset="0.35" stopColor="#ffb35c" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffb35c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path className="ag-ink" d={geo.d} />
      {geo.arcs.map((a) => <path key={`${a.from}-${a.to}`} className={watched.has(a.from) && watched.has(a.to) ? 'ag-arc is-seen' : 'ag-arc'} d={a.d} />)}
      <path ref={glow} className="ag-glow" d={geo.d} />
      <path ref={gold} className="ag-gold" d={geo.d} stroke="url(#ag-gold)" />
      <g ref={needle} className="ag-needle" style={{ opacity: 0 }}>
        <circle r={geo.mobile ? 9 : 12} className="ag-needle-glow" />
        <circle r={geo.mobile ? 2.2 : 2.6} className="ag-needle-tip" />
      </g>
      {geo.songs.map((s) => {
        const seen = watched.has(s.id);
        return (
          <g key={s.id} className={seen ? 'ag-node is-seen' : 'ag-node'}>
            <line x1={s.x + r + 3} y1={s.y} x2={s.edge - 7} y2={s.y} />
            {seen && <circle className="ag-node-halo" cx={s.x} cy={s.y} r={r * 3.2} />}
            <circle cx={s.x} cy={s.y} r={r} />
          </g>
        );
      })}
    </svg>
  );
}
