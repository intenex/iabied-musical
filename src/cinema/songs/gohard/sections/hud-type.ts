/**
 * No. 04's small HUD type, in one place: the slates (film + chapter, top left), and the sources, receipts, conditions
 * and readouts the heist's argument rests on. Sizes are design px (the frame's short side is 1080 in both aspects);
 * Martian Mono's capitals are ~0.75 of its size, so BODY 28 sets them ~14 px tall at 720p (720x1280 and 1280x720), the
 * phone floor. Review-c No. 04 item 7: the slates and sources were 10.5-15 px, ~6 px capitals at 720p.
 * Used by stage-hud.ts (intro, break, outro), v1-hud.ts (v1), v2.ts, v3.ts, bridge.ts, chorus.ts.
 */
export const HUD_TYPE = {
  /** sources, receipts, conditions, readouts: what the viewer must read */
  body: 28,
  /** the fine print under them (a citation's "src: …" line) and the slate's film + chapter lines */
  fine: 24,
  /** line pitch, as a multiple of the size */
  lead: 1.3,
  /** a HUD block wraps (at " · " first, then at spaces) to this fraction of the frame's width */
  wrap: { portrait: 0.86, landscape: 0.46 },
};

/** the soft dark card behind a HUD block over a bright set (the typewriter's paper, the clock face): its fill, how far it
 *  reaches past the type (design px), and its feathered edge */
export const HUD_BACKING = { fill: 'rgba(5,6,8,0.6)', pad: 16, feather: 26 };

/** draw HUD_BACKING behind a block whose rows span x0..x1 and y0..y1 (design px; y0 = the first row's top) */
export function hudBacking(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, a = 1) {
  if (a <= 0.01 || x1 <= x0) return;
  const p = HUD_BACKING.pad;
  c.save();
  c.globalAlpha *= a;
  c.fillStyle = HUD_BACKING.fill;
  c.shadowColor = HUD_BACKING.fill;
  c.shadowBlur = HUD_BACKING.feather;
  c.beginPath();
  c.roundRect(x0 - p, y0 - p, x1 - x0 + 2 * p, y1 - y0 + 2 * p, 10);
  c.fill();
  c.restore();
}

/** a HUD block's wrap width for this frame (design px) */
export function hudWrap(W: number, portrait: boolean) {
  return W * (portrait ? HUD_TYPE.wrap.portrait : HUD_TYPE.wrap.landscape);
}

/**
 * Wrap HUD lines to maxW with the context's current font: a line too long breaks at its " · " separators first
 * (the parts packed greedily, each new row starting on a part), then at spaces. Short lines pass through unchanged.
 */
export function wrapHud(c: CanvasRenderingContext2D, lines: string[], maxW: number): string[] {
  const out: string[] = [];
  const fits = (s: string) => c.measureText(s).width <= maxW;
  // greedy word wrap at width mw
  const greedy = (s: string, mw: number) => {
    const rows: string[] = [];
    let row = '';
    for (const w of s.split(' ')) {
      const next = row ? `${row} ${w}` : w;
      if (row && c.measureText(next).width > mw) {
        rows.push(row);
        row = w;
      } else row = next;
    }
    if (row) rows.push(row);
    return rows;
  };
  // balanced: the narrowest width that keeps the greedy row count, so the last row is never a lone word
  const byWords = (s: string) => {
    const n = greedy(s, maxW).length;
    let lo = maxW * 0.4;
    let hi = maxW;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (greedy(s, mid).length > n) lo = mid;
      else hi = mid;
    }
    out.push(...greedy(s, hi));
  };
  for (const ln of lines) {
    if (fits(ln)) {
      out.push(ln);
      continue;
    }
    let row = '';
    for (const part of ln.split(' · ')) {
      const next = row ? `${row} · ${part}` : part;
      if (row && !fits(next)) {
        out.push(row);
        row = part;
      } else row = next;
      if (!fits(row)) {
        byWords(row);
        row = '';
      }
    }
    if (row) out.push(row);
  }
  return out;
}
