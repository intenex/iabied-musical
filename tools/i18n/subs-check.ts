/**
 * The show's translated subtitles (public/show/subtitles/<lang>/<clip>.json; format in its README.md):
 *   npx tsx tools/i18n/subs-check.ts [lang ...] [--clip <id>]      check every file against the scene timing
 *   npx tsx tools/i18n/subs-check.ts <lang> --show [--clip <id>]   every card with its time, length and reading speed
 *   npx tsx tools/i18n/subs-check.ts --sheet [--clip <id>]         a translator's worksheet (Markdown): each line's
 *                                                                   time, its pauses, and a length budget per language
 *   npx tsx tools/i18n/subs-check.ts <lang> --skeleton              write any missing file/lines with their English
 * Every voiced line (public/show/timing/<clip>.json lines[]) needs an entry, in order, with its `i`; each card at most
 * two rows of LIMITS[lang].row characters; each `from` must match the English; reading speed under LIMITS[lang].cps.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SceneTiming, TimedDialogue } from '../../src/show/types.ts';
import { cardsOfLine, findFrom, timeCards, type SubFile, type SubLine } from '../../src/i18n/subs.ts';

const root = join(import.meta.dirname, '..', '..');
const TIMING = join(root, 'public/show/timing');
const SUBS = join(root, 'public/show/subtitles');
const argv = process.argv.slice(2);
const flag = (k: string) => argv.includes(k);
const opt = (k: string) => (argv.indexOf(k) >= 0 ? argv[argv.indexOf(k) + 1] : undefined);
const onlyClip = opt('--clip');
const langsArg = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--clip');

/**
 * Per language: characters in a row (ideally; `rowMax` is an error), and the reading speed (characters a second,
 * punctuation and spaces not counted): `cps` is the comfortable target, `cpsMax` is too fast to read.
 */
const LIMITS: Record<string, { row: number; rowMax: number; cps: number; cpsMax: number }> = {
  ja: { row: 16, rowMax: 18, cps: 6, cpsMax: 8 },
  'zh-Hans': { row: 16, rowMax: 18, cps: 8, cpsMax: 11 },
};
const limitsOf = (lang: string) => LIMITS[lang] ?? { row: 42, rowMax: 50, cps: 17, cpsMax: 21 };

// the English line's time on screen, as ShowData.cueAt shows it (LEAD before its first word; it holds HOLD after its
// last when the next line is far off)
const LEAD = 0.35;
const HOLD = 2.4;
const lineEnd = (L: TimedDialogue[], k: number) => {
  const cur = L[k];
  const next = L[k + 1];
  return next && next.t0 - cur.t1 < 4 ? next.t0 - LEAD : cur.t1 + HOLD;
};

const clips = readdirSync(TIMING)
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5))
  .filter((id) => !onlyClip || id === onlyClip)
  .sort();
const timingOf = (id: string): SceneTiming => {
  const j = JSON.parse(readFileSync(join(TIMING, `${id}.json`), 'utf8')) as SceneTiming;
  j.lines = [...j.lines].sort((a, b) => a.t0 - b.t0);
  return j;
};
const voiced = clips.filter((id) => timingOf(id).lines.length > 0);

const PUNCT = /[\s\p{P}\p{S}]/gu;
const chars = (s: string) => s.replace(PUNCT, '').length;
const rowsOf = (s: string) => s.split('\n');
const rowLen = (s: string) => [...s.replace(/ /g, '')].length;

// ------------------------------------------------------------------------------------------------ worksheet
if (flag('--sheet')) {
  const out: string[] = ['# Subtitle worksheet', '', 'Each line: speaker, time on screen, the English with its pauses (‖ = a pause of 0.35 s or more, with its length), and a length budget per language (characters at the comfortable reading speed; a card holds two rows of 16).', ''];
  for (const id of voiced) {
    const t = timingOf(id);
    out.push(`## ${id}  (${t.duration.toFixed(1)} s, ${t.lines.length} lines)`, '');
    t.lines.forEach((l, k) => {
      const end = lineEnd(t.lines, k);
      const dur = end - (l.t0 - LEAD);
      const parts: string[] = [];
      l.words.forEach((w, j) => {
        if (j > 0) {
          const gap = w.t0 - l.words[j - 1].t1;
          if (gap >= 0.35) parts.push(`‖${gap.toFixed(1)}`);
        }
        parts.push(w.text);
      });
      const budget = Object.entries(LIMITS)
        .map(([lang, L]) => `${lang} ≤${Math.max(4, Math.floor(L.cps * dur))}`)
        .join(', ');
      out.push(`- **${l.i}** ${l.speaker}  ${l.t0.toFixed(2)}–${l.t1.toFixed(2)} (on screen ${dur.toFixed(1)} s; ${budget})`, `  ${parts.join(' ')}`);
    });
    out.push('');
  }
  console.log(out.join('\n'));
  process.exit(0);
}

const langs = langsArg.length ? langsArg : existsSync(SUBS) ? readdirSync(SUBS).filter((d) => !d.includes('.')) : [];

// ------------------------------------------------------------------------------------------------ skeleton
if (flag('--skeleton')) {
  for (const lang of langs) {
    mkdirSync(join(SUBS, lang), { recursive: true });
    for (const id of voiced) {
      const t = timingOf(id);
      const p = join(SUBS, lang, `${id}.json`);
      const old = existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as SubFile) : null;
      const have = new Map((old?.lines ?? []).map((l) => [l.i, l]));
      const f: SubFile = {
        lang,
        clip: id,
        lines: t.lines.map((l) => {
          const o = have.get(l.i);
          return o ? { ...o, i: l.i, who: l.speaker, en: l.text } : { i: l.i, who: l.speaker, en: l.text, text: '' };
        }),
      };
      writeFileSync(p, format(f));
      console.log(`${lang}/${id}.json: ${t.lines.length} lines${old ? ' (kept the translations)' : ''}`);
    }
  }
  process.exit(0);
}

/** one line per subtitle line, cards on their own lines: easy to read and to diff */
function format(f: SubFile): string {
  const head = `{\n  "lang": ${JSON.stringify(f.lang)},\n  "clip": ${JSON.stringify(f.clip)},\n  "lines": [\n`;
  const body = f.lines
    .map((l) => {
      const base = `    { "i": ${l.i}, "who": ${JSON.stringify(l.who ?? '')}, "en": ${JSON.stringify(l.en ?? '')}`;
      if (l.cards?.length) {
        const cards = l.cards.map((c) => `      { ${c.from != null ? `"from": ${JSON.stringify(c.from)}, ` : ''}"text": ${JSON.stringify(c.text)} }`).join(',\n');
        return `${base},\n      "cards": [\n${cards}\n    ] }`;
      }
      return `${base},\n      "text": ${JSON.stringify(l.text ?? '')} }`;
    })
    .join(',\n');
  return `${head}${body}\n  ]\n}\n`;
}

// ------------------------------------------------------------------------------------------------ check
let errors = 0;
let warnings = 0;
const err = (s: string) => (errors++, console.log(`  ERROR ${s}`));
const warn = (s: string) => (warnings++, console.log(`  warn  ${s}`));
for (const lang of langs) {
  const L = limitsOf(lang);
  let lines = 0;
  let cardsN = 0;
  const speeds: { cps: number; where: string }[] = [];
  console.log(`== ${lang}`);
  for (const id of voiced) {
    const t = timingOf(id);
    const p = join(SUBS, lang, `${id}.json`);
    if (!existsSync(p)) {
      err(`${id}: missing`);
      continue;
    }
    let f: SubFile;
    try {
      f = JSON.parse(readFileSync(p, 'utf8'));
    } catch (e) {
      err(`${id}: bad JSON ${(e as Error).message}`);
      continue;
    }
    if (f.lang !== lang || f.clip !== id) err(`${id}: lang/clip say ${f.lang}/${f.clip}`);
    if (f.lines.length !== t.lines.length) err(`${id}: ${f.lines.length} lines, the timing has ${t.lines.length}`);
    t.lines.forEach((l, k) => {
      const e: SubLine | undefined = f.lines[k];
      const at = `${id} #${l.i}`;
      lines++;
      if (!e || e.i !== l.i) return err(`${at}: entry out of order (${e?.i})`);
      if (e.en != null && e.en !== l.text) warn(`${at}: the English changed since translating:\n          was "${e.en}"\n          now "${l.text}"`);
      const cards = cardsOfLine(e);
      if (!cards.length || cards.some((c) => !c.text.trim())) return err(`${at}: empty`);
      // anchors
      let k0 = 0;
      cards.forEach((c, j) => {
        if (j === 0) {
          if (c.from != null) warn(`${at}: the first card's "from" is ignored (it starts with the line)`);
          return;
        }
        if (c.from == null) return err(`${at} card ${j + 1}: no "from" (which English word does it start on?)`);
        const kk = findFrom(c.from, l.words, k0 + 1);
        if (kk < 0) return err(`${at} card ${j + 1}: "from": ${JSON.stringify(c.from)} doesn't match the English after word ${k0} (${l.words.map((w) => w.text).join(' ')})`);
        k0 = kk;
      });
      // shape and speed
      const timed = timeCards(e, l);
      const end = lineEnd(t.lines, k);
      timed.forEach((c, j) => {
        cardsN++;
        const rows = rowsOf(c.text);
        const where = `${at} card ${j + 1}`;
        if (rows.length > 2) err(`${where}: ${rows.length} rows (two at most): ${JSON.stringify(c.text)}`);
        rows.forEach((r) => {
          const n = rowLen(r);
          if (n > L.rowMax) err(`${where}: a ${n}-character row: "${r}"`);
          else if (n > L.row) warn(`${where}: a ${n}-character row: "${r}"`);
        });
        const t0 = j === 0 ? l.t0 - LEAD : c.t0;
        const t1 = j + 1 < timed.length ? timed[j + 1].t0 : end;
        const dur = Math.max(0.01, t1 - t0);
        const cps = chars(c.text) / dur;
        speeds.push({ cps, where: `${where} (${dur.toFixed(1)} s): ${c.text.replace(/\n/g, ' / ')}` });
        if (dur < 0.9 && j + 1 < timed.length) warn(`${where}: only ${dur.toFixed(2)} s on screen`);
        if (cps > L.cpsMax) err(`${where}: ${cps.toFixed(1)} characters a second (${chars(c.text)} in ${dur.toFixed(1)} s): ${c.text.replace(/\n/g, ' / ')}`);
        if (flag('--show')) console.log(`  ${where.padEnd(22)} ${t0.toFixed(2).padStart(6)}–${t1.toFixed(2).padEnd(6)} ${cps.toFixed(1).padStart(4)}/s  ${c.text.replace(/\n/g, ' / ')}`);
        // punctuation
        if (/^(ja|zh)/.test(lang)) {
          if (/[,.!?;:"]/.test(c.text.replace(/\d[.,:]\d/g, ''))) err(`${where}: half-width punctuation in "${c.text}" (use the full-width forms)`);
          if (/[。，、]$/.test(c.text.trim())) warn(`${where}: ends on ${c.text.trim().slice(-1)} (a card ends without 。/，/、)`);
          if (lang === 'ja' && /[“”]/.test(c.text)) err(`${where}: “” in Japanese (use 「」)`);
          if (lang.startsWith('zh') && /[「」]/.test(c.text)) err(`${where}: 「」 in Simplified Chinese (use “”)`);
        }
      });
    });
  }
  speeds.sort((a, b) => b.cps - a.cps);
  const over = speeds.filter((s) => s.cps > L.cps).length;
  console.log(`  ${lines} lines, ${cardsN} cards; ${over} cards over the comfortable ${L.cps}/s. Fastest:`);
  for (const s of speeds.slice(0, 8)) console.log(`    ${s.cps.toFixed(1)}/s  ${s.where}`);
}
console.log(`${errors} errors, ${warnings} warnings`);
process.exit(errors ? 1 : 0);
