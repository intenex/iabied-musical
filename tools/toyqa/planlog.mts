// planlog.mts <base> <out.json> <films…>: each film's camera plans in both aspects, one page at a time: every shot rendered
// at its start and its middle (__toyQA.camAt), with the planner's own [toy-plan] / [toy-wide] lines (&toycamdebug)
// (shot lists from the worktree's director, as sideshots.mts builds a side's)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const R = process.env.WT ?? new URL('../../out/wt-props', import.meta.url).pathname;
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const { parseScript } = await import(R + '/src/show/script.ts');
const { Director } = await import(R + '/src/show/director.ts');
const [base, out, ...films] = process.argv.slice(2);
const T = (v: string) => JSON.parse(readFileSync(`${R}/public/show/timing/${v}.json`, 'utf8'));
function shotsOf(v: string, asp: 'land' | 'port'): { t0: number; t1: number; kind: string; subject: string }[] {
  const [, id, side] = v.match(/^book-([0-9]+b?)(?:~(.+))?$/)!;
  const f = readdirSync(R + '/show/book').find((x) => x.startsWith(id + '-'))!;
  const script = parseScript(readFileSync(R + '/show/book/' + f, 'utf8'), f);
  let timing = T(`book-${id}${side ? '~' + side : ''}`);
  if (side) {
    const first = script.items.find((it: any) => it.side === side);
    const parent = T(`book-${id}`);
    const before = parent.lines.filter((l: any) => l.src < first.src);
    const anchor = before.length ? before[before.length - 1].t1 : 0;
    const seed = parent.events.filter((e: any) => (e.kind === 'do' || e.kind === 'set') && e.src < first.src && !/^\S+\s+(look|gesture)\b/.test(e.text)).map((e: any) => ({ ...e, t: 0, line: 0 }));
    timing = { ...timing, events: [...seed, ...timing.events] };
  }
  const speakers = new Set<string>(timing.lines.map((l: any) => l.speaker));
  const d = new Director(script, timing, [...speakers]);
  // (each aspect's own list: 9:16 has the script's `@shot port …` cuts, director.ts PORT_SHOT)
  d.portrait = asp === 'port';
  return d.shots.map((s: any) => ({ t0: s.t0, t1: Math.min(s.t1, timing.duration), kind: s.kind, subject: s.subject ?? '' }));
}
const browser = await launch();
const res: Record<string, unknown> = {};
for (const v of films) {
  for (const [asp, w, h] of [['land', 640, 360], ['port', 360, 640]] as const) {
    const shots = shotsOf(v, asp);
    const t0 = performance.now();
    let logs: string[] = [];
    let cams: unknown[] = [];
    // (a page the dev server reloads under us, a dependency optimised on first sight, is opened again)
    for (let attempt = 0; ; attempt++) {
      logs = [];
      try {
        const { page, duration } = await openRenderPage(browser, base, v, w, h, '&toyqa=1&toycamdebug');
        page.on('console', (m: any) => {
          const s = m.text();
          if (s.startsWith('[toy-plan]') || s.startsWith('[toy-wide]')) logs.push(s);
        });
        const ts: number[] = [];
        for (const s of shots) {
          if (s.t0 >= duration - 0.05) continue;
          ts.push(+Math.min(duration - 0.05, s.t0 + 0.02).toFixed(3), +Math.min(duration - 0.05, (s.t0 + s.t1) / 2).toFixed(3));
        }
        cams = await page.evaluate((x: number[]) => window.__toyQA!.camAt(x), ts);
        await page.close();
        break;
      } catch (e) {
        if (attempt >= 2) throw e;
        console.log('PLANRETRY', v, asp, String(e).slice(0, 120));
      }
    }
    res[`${v}|${asp}`] = { cams, logs };
    console.log('PLANLOG', v, asp, cams.length, 'samples', logs.length, 'plan lines', ((performance.now() - t0) / 1000).toFixed(0), 's');
  }
  writeFileSync(out, JSON.stringify(res));
}
writeFileSync(out, JSON.stringify(res));
await browser.close();
process.exit(0);
