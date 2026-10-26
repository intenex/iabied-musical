// mv-kit2: HUD-only lyric probe. Runs each frame's update() once and the HUD callback (no GL), and logs every
// drawLyrics call's ground (theme, vis, drawn line alphas) via the TEMP-DBG hook in kit/lyrics.ts.
//   npx tsx tools/mvqa/slips/kit2-probe.mts --video world-3d --base http://127.0.0.1:5297 [--w 384 --h 216] [--from s --to s] > out.jsonl
// (run from the worktree whose dev server --base points at; the probe needs a TEMPORARY __lyrDbg hook in
// drawLyricsNow, never committed)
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
const base = args.get('base') ?? 'http://127.0.0.1:5297';
const w = Number(args.get('w') ?? 384);
const h = Number(args.get('h') ?? 216);
const fps = 30;
const browser = await launch();
const r = await openRenderPage(browser, base, video, w, h, '&samples=1');
const page = r.page;
await page.evaluate(async () => {
  const spec = '/src/cinema/cinema.ts';
  const m: any = await import(spec);
  (globalThis as any).__lyrDbg = [];
  m.Cinema.prototype.frame = function (t: number, update: any, hud?: () => void) {
    update({ t, frameT: t, k: 0, n: 1 });
    (globalThis as any).__lyrT = t;
    hud?.();
  };
});
const from = Number(args.get('from') ?? 0);
const to = Math.min(r.duration, Number(args.get('to') ?? r.duration));
const f0 = Math.round(from * fps);
const f1 = Math.round(to * fps);
for (let f = f0; f <= f1; f += 60) {
  const rows = await page.evaluate(
    async ([a, b]: number[]) => {
      (globalThis as any).__lyrDbg = [];
      for (let i = a; i < b; i++) await (window as any).__render(i / 30);
      return (globalThis as any).__lyrDbg;
    },
    [f, Math.min(f + 60, f1 + 1)],
  );
  for (const row of rows) process.stdout.write(JSON.stringify(row) + '\n');
}
await browser.close();
