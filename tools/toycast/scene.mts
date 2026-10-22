// a SceneInfo built in node the way scene-video.ts builds it (main scenes only); its director gives the 16:9 shot list,
// or the 9:16 one (with the script's `@shot port …` cuts, director.ts PORT_SHOT) with `portrait` or ASP=port
import { readFileSync, readdirSync } from 'node:fs';
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { parseScript } = await import(R + '/src/show/script.ts');
const { Director } = await import(R + '/src/show/director.ts');
const { Blocking } = await import(R + '/src/show/stage/blocking.ts');
export function loadScene(n: string, portrait = process.env.ASP === 'port') {
  const f = readdirSync(R + '/show/book').find((x) => x.startsWith(n + '-'))!;
  const script = parseScript(readFileSync(R + '/show/book/' + f, 'utf8'), f);
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/book-${n}.json`, 'utf8'));
  const speakers = new Set<string>(timing.lines.map((l: any) => l.speaker));
  const cast = [...speakers];
  for (const e of timing.events) if (e.kind === 'do' && !cast.includes(e.text.split(/\s+/)[0])) cast.push(e.text.split(/\s+/)[0]);
  const blocking = new Blocking(timing, cast, { lamp: 'on', window: 'closed', door: 'closed', phone: 'down', laptop: 'on', icecube: 1 });
  const director = new Director(script, timing, cast.filter((c) => speakers.has(c)));
  director.portrait = portrait;
  return { id: 'book-' + n, meta: script.meta, script, timing, director, blocking, cast, clock0: 0 };
}
