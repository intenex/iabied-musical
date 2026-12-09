// LYRIC SWAPS: walks a film frame by frame with no GL (each section's update and the HUD callback only, fast) and reports
// how its read-along behaves at speed, from what the kit actually draws (window.__lyricPanel, window.__lyricDrawn):
//   BARE    a panel on screen with no words on it (longest run in frames; the brief's rule: at most a frame or two)
//   DIP     a panel's strength falling and coming back (the plate blinks)
//   POP     a panel gone in one frame from >= 0.5 strength
//   JUMP    a line moving more than --jump px (design) between two frames while it's up (a look's place changing under it)
//   OVER    two lines' words on the same panel in one frame, boxes overlapping, both over --over strength
//   SPILL   words past their panel's edge
//   SIZE    a panel's width or height changing by more than --size px in one frame
//   STACK   three or more lines drawn at once, or two lines over --over strength with their boxes overlapping (no panel)
//   npx tsx tools/mvqa/lyricswaps.mts --base http://127.0.0.1:5520 --video life-3d [--w 1920 --h 1080] [--from s --to s] [--q '&lang=ja'] [--json out.json] [--max 40]
//   --dump 1: each frame's panels and lines (--dump full: all of it as JSON, for tools/mvqa/kitdiff.sh);  --callouts 1 --step 15: when each hud.ts callout second line is drawn (every 15th frame)
// Run it from the worktree whose dev server --base points at. It renders nothing, so it can run beside a render.
const R = process.cwd() + '/';
const { launch, openRenderPage } = await import(R + 'render/browser.ts');
const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) {
    const n = process.argv[i + 1];
    if (!n || n.startsWith('--')) args.set(a.slice(2), 'true');
    else (args.set(a.slice(2), n), i++);
  }
}
const video = args.get('video')!;
const base = args.get('base') ?? 'http://127.0.0.1:5520';
const w = Number(args.get('w') ?? 1920);
const h = Number(args.get('h') ?? 1080);
const fps = Number(args.get('fps') ?? 30);
const JUMP = Number(args.get('jump') ?? 30);
const OVER = Number(args.get('over') ?? 0.25);
const SIZE = Number(args.get('size') ?? 40);
const browser = await launch();
const r = await openRenderPage(browser, base, video, w, h, '&samples=1' + (args.get('q') ?? ''));
const page = r.page;
await page.evaluate(async () => {
  const spec = '/src/cinema/cinema.ts';
  const m: any = await import(spec);
  m.Cinema.prototype.frame = function (t: number, update: any, hud?: () => void) {
    update({ t, frameT: t, k: 0, n: 1 });
    hud?.();
  };
  (globalThis as any).__lyricPanel = [];
  (globalThis as any).__lyricDrawn = [];
  (globalThis as any).__calloutSubs = [];
});
const STEP = Number(args.get('step') ?? 1);
const from = Number(args.get('from') ?? 0);
const to = Math.min(r.duration, Number(args.get('to') ?? r.duration));
const f0 = Math.round(from * fps);
const f1 = Math.round(to * fps);
type Line = { text: string; a: number; box: number[] };
type Panel = { theme: string; vis: number; panel: number[] | null; lines: Line[] };
type Drawn = { text: string; a: number; x: number; y: number; box: number[] };
const frames: { f: number; panels: Panel[]; drawn: Drawn[]; subs: string[] }[] = [];
for (let f = f0; f <= f1; f += 60 * STEP) {
  const rows = await page.evaluate(
    async ([a, b, rate, step]: number[]) => {
      const g = globalThis as any;
      const out: unknown[] = [];
      for (let i = a; i < b; i += step) {
        g.__lyricPanel.length = 0;
        g.__lyricDrawn.length = 0;
        g.__calloutSubs.length = 0;
        await (window as any).__render(i / rate);
        out.push({ f: i, panels: JSON.parse(JSON.stringify(g.__lyricPanel)), drawn: JSON.parse(JSON.stringify(g.__lyricDrawn)), subs: [...g.__calloutSubs] });
      }
      return out;
    },
    [f, Math.min(f + 60 * STEP, f1 + 1), fps, STEP],
  );
  frames.push(...(rows as typeof frames));
}
await browser.close();
// --callouts: each callout second line, from when to when it's drawn
if (args.get('callouts')) {
  const seen = new Map<string, [number, number]>();
  for (const fr of frames) for (const v of fr.subs) seen.set(v, [seen.get(v)?.[0] ?? fr.f / fps, fr.f / fps]);
  for (const [v, [a, b]] of seen) console.log(`  CALLOUT ${a.toFixed(2)}-${b.toFixed(2)} "${v}"`);
}
// --dump: each frame's panels and lines, compactly (for a short --from/--to)
// (--dump full: everything the kit reported, as JSON: each panel's outline and lines' boxes, each drawn line's place)
if (args.get('dump') === 'full') for (const fr of frames) console.log((fr.f / fps).toFixed(3), JSON.stringify([fr.panels, fr.drawn]));
else if (args.get('dump'))
  for (const fr of frames)
    console.log(
      (fr.f / fps).toFixed(3),
      fr.panels.map((p) => `[${p.theme} v${p.vis.toFixed(2)} ${p.panel ? `w${(p.panel[2] - p.panel[0]).toFixed(0)} h${(p.panel[3] - p.panel[1]).toFixed(0)} y${p.panel[1].toFixed(0)}` : 'free'}]`).join(' '),
      fr.drawn.map((d) => `"${d.text.slice(0, 22)}" a${d.a.toFixed(2)} y${d.y.toFixed(0)}`).join(' | '),
    );

const hits: { kind: string; t: number; n: number; note: string }[] = [];
const push = (kind: string, f: number, n: number, note: string) => hits.push({ kind, t: +(f / fps).toFixed(3), n, note });
const overlaps = (a: number[], b: number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
// a panel's frame record: the strongest panel the frame's calls drew (one panel per call; a hand-off between sections draws two)
let bare = 0;
let bareFrom = 0;
let bareTheme = '';
for (let k = 0; k <= frames.length; k++) {
  const fr = frames[k];
  const isBare = !!fr && fr.panels.some((p) => p.panel && p.vis > 0.3) && !fr.panels.some((p) => p.panel && p.lines.some((l) => l.a > 0.12));
  if (isBare) {
    if (!bare) bareFrom = fr.f;
    bare++;
    bareTheme = fr.panels.find((p) => p.panel)?.theme ?? '';
  } else if (bare) {
    push('BARE', bareFrom, bare, `${bare} frame(s) ${bareTheme}`);
    bare = 0;
  }
  if (!fr) break;
  for (const p of fr.panels) {
    if (!p.panel) continue;
    for (const l of p.lines) {
      if (l.a > 0.3 && (l.box[0] < p.panel[0] - 1 || l.box[2] > p.panel[2] + 1 || l.box[1] < p.panel[1] - 1 || l.box[3] > p.panel[3] + 1)) {
        const by = Math.max(p.panel[0] - l.box[0], l.box[2] - p.panel[2], p.panel[1] - l.box[1], l.box[3] - p.panel[3]);
        push('SPILL', fr.f, 1, `${by.toFixed(0)} px a=${l.a.toFixed(2)} "${l.text.slice(0, 40)}"`);
      }
    }
    const ls = p.lines.filter((l) => l.a > OVER);
    for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) if (overlaps(ls[i].box, ls[j].box)) push('OVER', fr.f, 1, `"${ls[i].text.slice(0, 24)}" a=${ls[i].a.toFixed(2)} x "${ls[j].text.slice(0, 24)}" a=${ls[j].a.toFixed(2)}`);
  }
  const prev = frames[k - 1];
  if (prev) {
    const pp = prev.panels.find((p) => p.panel);
    const pn = fr.panels.find((p) => p.panel);
    if (pp && pn && pp.theme === pn.theme) {
      const dw = Math.abs(pp.panel![2] - pp.panel![0] - (pn.panel![2] - pn.panel![0]));
      const dh = Math.abs(pp.panel![3] - pp.panel![1] - (pn.panel![3] - pn.panel![1]));
      if (dw > SIZE || dh > SIZE) push('SIZE', fr.f, 1, `${pn.theme} w ${dw.toFixed(0)} h ${dh.toFixed(0)}`);
    }
    if (pp && !pn && pp.vis >= 0.5) push('POP', fr.f, 1, `${pp.theme} vis ${pp.vis.toFixed(2)} -> gone "${pp.lines[0]?.text.slice(0, 40) ?? ''}"`);
    for (const d of fr.drawn) {
      const q = prev.drawn.find((x) => x.text === d.text);
      if (q && q.a > 0.1 && d.a > 0.1) {
        const dd = Math.hypot(d.x - q.x, d.y - q.y);
        if (dd > JUMP) push('JUMP', fr.f, 1, `${dd.toFixed(0)} px "${d.text.slice(0, 40)}"`);
      }
    }
  }
  // a dip: strength fell by > 0.1 and is back within 12 frames
  const vis = (x: (typeof frames)[number] | undefined) => (x ? Math.max(0, ...x.panels.filter((p) => p.panel).map((p) => p.vis)) : 0);
  if (k > 0 && vis(fr) < vis(frames[k - 1]) - 0.02) {
    const v0 = vis(frames[k - 1]);
    let low = vis(fr);
    for (let j = k + 1; j < Math.min(frames.length, k + 12); j++) {
      const v = vis(frames[j]);
      low = Math.min(low, v);
      // (a panel that truly went, low = 0, and a new one coming up after a gap isn't a dip)
      if (low > 0.02 && low < v0 - 0.1 && v > low + 0.1) {
        push('DIP', fr.f, j - k, `vis ${v0.toFixed(2)} -> ${low.toFixed(2)} -> ${v.toFixed(2)}`);
        break;
      }
    }
  }
  const up = fr.drawn.filter((d) => d.a > OVER);
  const noPanel = !fr.panels.some((p) => p.panel);
  if (up.length >= 3) push('STACK', fr.f, up.length, up.map((d) => `"${d.text.slice(0, 18)}"`).join(' '));
  else if (noPanel) for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) if (overlaps(up[i].box, up[j].box)) push('STACK', fr.f, 2, `over: "${up[i].text.slice(0, 20)}" a=${up[i].a.toFixed(2)} x "${up[j].text.slice(0, 20)}" a=${up[j].a.toFixed(2)}`);
}
// runs of the same kind in adjoining frames collapse to one row
const rows: typeof hits = [];
for (const x of hits.sort((a, b) => a.t - b.t || a.kind.localeCompare(b.kind))) {
  const y = [...rows].reverse().find((q) => q.kind === x.kind);
  if (y && x.kind !== 'BARE' && x.t - (y.t + (y.n - 1) / fps) < 1.5 / fps) y.n++;
  else rows.push({ ...x });
}
const counts: Record<string, number> = {};
for (const x of rows) counts[x.kind] = (counts[x.kind] ?? 0) + 1;
const bares = rows.filter((x) => x.kind === 'BARE');
console.log(`${video} ${w}x${h} ${from}-${to} s: ${JSON.stringify(counts)}; longest bare ${Math.max(0, ...bares.map((b) => b.n))} frames`);
const only = args.get('kinds')?.split(',');
const max = Number(args.get('max') ?? 40);
for (const x of rows.filter((q) => !only || only.includes(q.kind)).slice(0, max)) console.log(`  ${x.kind.padEnd(5)} ${x.t.toFixed(3)} (${x.n}f) ${x.note}`);
if (args.get('json')) (await import('node:fs')).writeFileSync(args.get('json')!, JSON.stringify(rows));
