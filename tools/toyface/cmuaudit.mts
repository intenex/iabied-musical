// npx tsx tools/toyface/cmuaudit.mts <tree> [top]   (pixar-lips L5, 2026-10-29; no browser, no writes)
// Every word the show says, as lipsync.ts says it from its spelling, against the CMU Pronouncing Dictionary
// (src/show/cmu-lexicon.ts, tools/toyface/cmulex.mts): the words whose
//   syllables   count differs (vowelGroups/syllablesOf against the dictionary's vowels);
//   stress      full syllables differ (ours: not `weak`; the dictionary's: stress 1 or 2; one-syllable words skipped);
//   vowels      shape differs, by occurrence in the films (the vowel lip keys of each word, lipKeysOf, against the shapes
//               the dictionary's vowel allows, VOWEL_OK below): a rounded vowel said unrounded or the reverse, an open one
//               said close, a glide missing or added. Unstressed vowels only on rounding;
//   consonants  lip contacts differ: closures (M/B/P), bites (F/V), W puckers, TH and SH/CH keys against the phonemes.
// Each list by how often the show says the word, with ours and the dictionary's. TOY_OFF as lipsync.ts.
import { readFileSync, readdirSync } from 'node:fs';
const R = (process.argv[2] ?? process.cwd()).replace(/\/$/, '');
const TOP = Number(process.argv[3] ?? 40);
const { syllablesOf, lipKeysOf, speechWords } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const { CMU_LEXICON } = await import(R + '/src/show/cmu-lexicon.ts');
const films = readdirSync(R + '/public/show/timing').filter((f) => /^book-\d/.test(f)).map((f) => f.replace(/\.json$/, ''));
const VOW = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)([012])$/;
type Ph = { p: string; s: number };
/** the dictionary's pronunciations of a word, each as phonemes (a vowel with its stress) */
const variantsOf = (w: string): Ph[][] | null => {
  const e = CMU_LEXICON[w] ?? CMU_LEXICON[w.toLowerCase()];
  if (!e) return null;
  return e.split('|').map((v: string) => v.split(' ').map((x: string) => { const m = VOW.exec(x); return m ? { p: m[1], s: +m[2] } : { p: x, s: -1 }; }));
};
/** the variant nearest ours: the same number of syllables, then the same full syllables (ours: `weak` per syllable) */
const phonesOf = (w: string, ours?: { weak: boolean }[]): Ph[] | null => {
  const vs = variantsOf(w);
  if (!vs) return null;
  if (!ours) return vs[0];
  const score = (v: Ph[]) => {
    const pv = v.filter((x) => x.s >= 0);
    if (pv.length !== ours.length) return 100 + Math.abs(pv.length - ours.length);
    return pv.reduce((n, x, i) => n + ((x.s > 0) === !ours[i].weak ? 0 : 1), 0);
  };
  return vs.reduce((b, v) => (score(v) < score(b) ? v : b), vs[0]);
};
/** words lipsync.ts reduces (its FUNC): their vowels may all be the relaxed "uh" (L1) */
const FUNCW = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'be', 'been', 'it', "it's", 'for', 'with', 'as', 'by', 'from', 'so', 'do', 'does', 'did', 'have', 'has', 'had', 'if', 'that', 'this', 'we', 'us', 'he', 'she', 'they', 'them', 'you', 'i', 'me', 'my', 'your', 'our', 'his', 'her', 'its', 'their', 'just', 'than', 'then', 'can', 'could', 'should', 'will', 'would', "that's", "they're", "we're", "there's", "what's", 'into', 'about', 'oh', 'um', 'uh']);
/** the dictionary's vowel, stressed, as our shapes may say it (a glide as "first>second") */
const VOWEL_OK: Record<string, string[]> = {
  AA: ['A', 'AW'], AE: ['A'], AH: ['A', 'UH'], AO: ['AW', 'O'], AW: ['A>U'], AY: ['A>I'], EH: ['E'], ER: ['R'],
  EY: ['E>I', 'E'], IH: ['I', 'E'], IY: ['I'], OW: ['O>U', 'O'], OY: ['O>I'], UH: ['UL', 'U'], UW: ['U'],
};
const ROUNDED = new Set(['U', 'UL', 'O', 'W']);
const roundV = (p: string) => ['UW', 'UH', 'OW', 'OY', 'AO', 'AW'].includes(p);
const cnt = new Map<string, number>();
const syl: Map<string, string> = new Map(), str: Map<string, string> = new Map();
const vow = new Map<string, { n: number; ours: Map<string, number>; cmu: string }>();
const con = new Map<string, { n: number; ours: Map<string, number>; cmu: string }>();
let occ = 0, nKeys = 0, skipped = 0;
for (const film of films) {
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  const scene = { timing } as any;
  for (const id of [...new Set(timing.lines.map((l: any) => l.speaker))] as string[]) {
    const tr = lipKeysOf(scene, id);
    // (the speaker's words in buildTrack's order: each line's voice characters split into words as it splits them)
    const texts: string[] = [];
    for (const l of timing.lines) {
      if (l.speaker !== id) continue;
      if (l.chars && l.chars.text.length) {
        // (as buildTrack cuts them, lipsync.ts speechWords: pixar-lips r2's numbers are their words, "a.m." one word by its letters)
        for (const w of speechWords(l.chars.text)) {
          if (w.say) texts.push(...w.say);
          else texts.push(w.letters ? w.text.replace(/[^A-Za-z]/g, '').toUpperCase() : w.text);
        }
      } else for (const w of l.words) texts.push(w.text.replace(/[^A-Za-z']/g, ''));
    }
    if (texts.length !== tr.words.length) { skipped++; continue; }
    const byW = new Map<number, any[]>();
    for (const k of tr.lips) if (k.wd !== undefined) (byW.get(k.wd) ?? byW.set(k.wd, []).get(k.wd)!).push(k);
    texts.forEach((raw, wi) => {
      const acro = /^[A-Z]{2,4}$/.test(raw.replace(/'/g, ''));
      const w = acro ? raw.replace(/'/g, '') : raw.toLowerCase().replace(/^'+|'+$/g, '');
      const ph = phonesOf(w, acro ? undefined : (syllablesOf(w) as { weak: boolean }[]));
      if (!ph) return;
      occ++;
      cnt.set(w, (cnt.get(w) ?? 0) + 1);
      const ks = (byW.get(wi) ?? []).sort((a, b) => a.t0 - b.t0);
      nKeys += ks.length;
      // vowels: one syllable per jaw key, its shapes in order
      const sy: string[] = [];
      const seen = new Map<unknown, number>();
      for (const k of ks) {
        if (!k.vowel) continue;
        if (seen.has(k.jk)) sy[seen.get(k.jk)!] += '>' + k.shape;
        else (seen.set(k.jk, sy.length), sy.push(k.shape));
      }
      const pv = ph.filter((x) => x.s >= 0);
      if (!acro && sy.length === pv.length) {
        const bad: string[] = [];
        pv.forEach((v, i) => {
          const o = sy[i], first = o.split('>')[0];
          if (FUNCW.has(w) && (o === 'UH' || first === 'UH')) return;
          if (v.s === 0) {
            // (unstressed: only the rounding, an "oo" said flat or a schwa rounded)
            if (roundV(v.p) !== ROUNDED.has(first) && !(v.p === 'AH' || v.p === 'IH' || v.p === 'ER')) bad.push(`${v.p}${v.s}:${o}`);
            else if ((v.p === 'AH' || v.p === 'IH') && ROUNDED.has(first)) bad.push(`${v.p}${v.s}:${o}`);
          } else if (!VOWEL_OK[v.p].includes(o) && !VOWEL_OK[v.p].includes(first)) bad.push(`${v.p}${v.s}:${o}`);
        });
        if (bad.length) {
          const e = vow.get(w) ?? { n: 0, ours: new Map(), cmu: pv.map((v) => v.p + v.s).join(' ') };
          e.n++;
          const key = sy.join(' ');
          e.ours.set(key, (e.ours.get(key) ?? 0) + 1);
          vow.set(w, e);
        }
      }
      // consonants: the lip contacts, ours against the dictionary's
      const cOurs = { MBP: ks.filter((k) => k.close).length, FV: ks.filter((k) => k.shape === 'FV').length, W: ks.filter((k) => !k.vowel && (k.shape === 'W' || k.wE)).length, TH: ks.filter((k) => k.shape === 'TH').length, CH: ks.filter((k) => k.shape === 'CH').length };
      const P = ph.map((x) => x.p);
      // (a doubled sound is one: "some more" is two words; inside a word M M doesn't occur)
      const cCmu = { MBP: P.filter((p) => p === 'M' || p === 'B' || p === 'P').length, FV: P.filter((p) => p === 'F' || p === 'V').length, W: P.filter((p) => p === 'W').length, TH: P.filter((p) => p === 'TH' || p === 'DH').length, CH: P.filter((p) => p === 'SH' || p === 'CH' || p === 'JH' || p === 'ZH').length };
      // (an M then B/P is one closure: "number", "jumped")
      for (let i = 0; i + 1 < P.length; i++) if (P[i] === 'M' && (P[i + 1] === 'B' || P[i + 1] === 'P')) cCmu.MBP--;
      const diff = (Object.keys(cCmu) as (keyof typeof cCmu)[]).filter((k) => cOurs[k] !== cCmu[k]);
      if (diff.length && !acro) {
        const e = con.get(w) ?? { n: 0, ours: new Map(), cmu: diff.map((k) => `${k} ${cCmu[k]}`).join(', ') };
        e.n++;
        const key = diff.map((k) => `${k} ${cOurs[k]}`).join(', ');
        e.ours.set(key, (e.ours.get(key) ?? 0) + 1);
        con.set(w, e);
      }
    });
  }
}
// syllables and stress, once per word
for (const w of cnt.keys()) {
  if (/^[A-Z]+$/.test(w)) continue;
  const ours = syllablesOf(w) as { grp: string; weak: boolean; prim: boolean }[];
  const ph = phonesOf(w, ours)!;
  const pv = ph.filter((x) => x.s >= 0);
  if (ours.length !== pv.length) syl.set(w, `ours ${ours.length} (${ours.map((g) => g.grp).join('-')}), the dictionary's ${pv.length} (${ph.map((x) => (x.s >= 0 ? x.p + x.s : x.p)).join(' ')})`);
  else if (pv.length >= 2) {
    const o = ours.map((g) => (g.weak ? 0 : 1)).join(''), c = pv.map((v) => (v.s > 0 ? 1 : 0)).join('');
    if (o !== c) str.set(w, `ours ${ours.map((g) => (g.weak ? g.grp.toLowerCase() : g.grp.toUpperCase())).join('-')}, the dictionary's ${pv.map((v) => v.p + v.s).join(' ')}`);
  }
}
const byN = (m: Map<string, unknown>) => [...m.keys()].sort((a, b) => (cnt.get(b) ?? 0) - (cnt.get(a) ?? 0));
console.log(`${cnt.size} words, ${occ} said in the films (${skipped} speaker-films skipped: their words didn't line up)`);
console.log(`\n== syllables differ: ${syl.size} words (${byN(syl).reduce((s, w) => s + cnt.get(w)!, 0)} times)`);
for (const w of byN(syl).slice(0, TOP)) console.log(`  ${String(cnt.get(w)).padStart(3)} ${w.padEnd(18)} ${syl.get(w)}`);
console.log(`\n== stress differs (full syllables, 2+): ${str.size} words (${byN(str).reduce((s, w) => s + cnt.get(w)!, 0)} times)`);
for (const w of byN(str).slice(0, TOP)) console.log(`  ${String(cnt.get(w)).padStart(3)} ${w.padEnd(18)} ${str.get(w)}`);
const vn = [...vow.values()].reduce((s, e) => s + e.n, 0);
console.log(`\n== vowels differ: ${vow.size} words, ${vn} of ${occ} times`);
for (const w of [...vow.keys()].sort((a, b) => vow.get(b)!.n - vow.get(a)!.n).slice(0, TOP)) { const e = vow.get(w)!; console.log(`  ${String(e.n).padStart(3)} ${w.padEnd(18)} ours ${[...e.ours].map(([k, n]) => `${k}${n > 1 && e.ours.size > 1 ? ` x${n}` : ''}`).join(' | ')}; the dictionary's ${e.cmu}`); }
const cn = [...con.values()].reduce((s, e) => s + e.n, 0);
console.log(`\n== lip contacts differ: ${con.size} words, ${cn} of ${occ} times`);
for (const w of [...con.keys()].sort((a, b) => con.get(b)!.n - con.get(a)!.n).slice(0, TOP)) { const e = con.get(w)!; console.log(`  ${String(e.n).padStart(3)} ${w.padEnd(18)} ours ${[...e.ours].map(([k, n]) => `${k}${n > 1 && e.ours.size > 1 ? ` x${n}` : ''}`).join(' | ')}; the dictionary's ${e.cmu}`); }
