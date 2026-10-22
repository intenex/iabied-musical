// usage: [ASP=port] R=<tree> npx tsx tools/toycam/shots.mts <NN> [side] -> the film's shot list as that tree's engine builds it
// (SHOT t0 t1 kind subject other), a side film's with the parent's state up to where it branches. R defaults to here.
// ASP=port: the 9:16 list, with the script's `@shot port …` cuts (director.ts PORT_SHOT); else the 16:9 one.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const R = process.env.R ?? fileURLToPath(new URL('../..', import.meta.url));
const { parseScript } = await import(R + '/src/show/script.ts');
const { Director } = await import(R + '/src/show/director.ts');
const [id, side] = process.argv.slice(2);
const f = readdirSync(R + '/show/book').find((x) => x.startsWith(id + '-'))!;
const script = parseScript(readFileSync(R + '/show/book/' + f, 'utf8'), f);
const T = (v: string) => JSON.parse(readFileSync(`${R}/public/show/timing/${v}.json`, 'utf8'));
let timing = T(side ? `book-${id}~${side}` : `book-${id}`);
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
d.portrait = process.env.ASP === 'port';
for (const s of d.shots) console.log('SHOT', s.t0.toFixed(2), Math.min(s.t1, timing.duration).toFixed(2), s.kind, s.subject ?? '', s.other ?? '');
