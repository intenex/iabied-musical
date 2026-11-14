// the attitude coverage of every film (express.ts): npx tsx tools/toyact/express-all.mts
// per film: its lines, how many have an attitude of their own, the keys per actor, and every tag that names none
import { readdirSync, readFileSync } from 'node:fs';
const R = process.cwd();
const { attitudesOf } = await import(R + '/src/cinema/look/toy/express.ts');
const none = new Map<string, number>();
const count = new Map<string, number>();
let lines = 0, with1 = 0;
for (const f of readdirSync(R + '/public/show/timing').filter((x) => /^book-.*\.json$/.test(x)).sort()) {
  const d = JSON.parse(readFileSync(R + '/public/show/timing/' + f, 'utf8'));
  let n = 0, w = 0;
  for (const l of d.lines) {
    n++;
    let any = false;
    for (const tag of l.tags) {
      const a = attitudesOf(tag);
      if (a) { any = true; count.set(a[0], (count.get(a[0]) ?? 0) + 1); }
      else none.set(tag, (none.get(tag) ?? 0) + 1);
    }
    if (any) w++;
  }
  lines += n; with1 += w;
  console.log(`${f.replace('.json', '').padEnd(28)} ${String(w).padStart(3)}/${n} lines with an attitude`);
}
console.log(`ALL ${with1}/${lines}`);
console.log('attitudes:', [...count].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
console.log('tags with none:', [...none].sort((a, b) => b[1] - a[1]).map(([k, v]) => `"${k}" ${v}`).join('; '));
