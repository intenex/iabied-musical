// npx tsx tools/toyface/lipsprobe.mts <tree> [films...]   (pixar-lips, 2026-10-29; no browser, no writes)
// The lip-sync's rhythm and restraint, measured as docs/research/lipsync-pro.md §2-3 measures them (its probes lsprobe1-5,
// merged, with the measures each of its items L1-L10 is judged by). TOY_OFF=<names> plays lipsync.ts with those switches off.
//   accents (L1)   the jaw's ask J by class: function words / a content word's unstressed syllables / its stressed ones
//                  (median and quartiles), and each line's peak / median (lines of 4+ syllables); and the played jaw's peak
//                  over each syllable's vowel by the same classes
//   pauses (L2)    gaps inside a line between words, 0.2-0.6 s and 0.6 s+: the share where the jaw shuts (< 0.03) for a frame,
//                  the shut frames' share, the longest shut run; and the jaw's median in the short gaps
//   corners (L3)   the phrases' corner keys: lead-side switches (the research's count: a side's corner channel 0.2+; and every
//                  phrase's side by its L - R difference) per minute of speech; the corners' mouthSide travel per second
//   keys (L4)      the lip keys by shape (v: a vowel's, c: a consonant's), and the L keys' share
//   moves (L4/L10) one-frame moves over 0.1 and 0.2 per lip channel over the speech, 30 fps; and flicks: a move of 0.08+ that
//                  comes back 0.08+ within two frames
//   jaw            reversals per second of speech at 0.08 / 0.15 / 0.25 / 0.4, the jawOpen spread over speech frames
//   anticipation (L9) every word after 0.25 s+ of silence that starts on M/B/P, F/V or W: how long its shape forms (10% -> 90%
//                  of its most, frames) and the mouth's opening before its sound (a dark opening ahead of the voice)
import { readFileSync, readdirSync } from 'node:fs';
const R = process.argv[2].replace(/\/$/, '');
const filmsA = process.argv.slice(3);
const { lipsyncAt, lipKeysOf, voiceWordSpans } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = filmsA.length ? filmsA : readdirSync(R + '/public/show/timing').filter((f) => /^book-\d/.test(f)).map((f) => f.replace(/\.json$/, ''));
const FPS = 30;
const FUNC = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'be', 'been', 'it', "it's", 'for', 'with', 'as', 'by', 'from', 'so', 'do', 'does', 'did', 'have', 'has', 'had', 'if', 'that', 'this', 'we', 'us', 'he', 'she', 'they', 'them', 'you', 'i', 'me', 'my', 'your', 'our', 'his', 'her', 'its', 'their', 'just', 'than', 'then', 'can', 'could', 'should', 'will', 'would', "that's", "they're", "we're", "there's", "what's", 'into', 'about', 'oh', 'um', 'uh']);
const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const f2 = (x: number) => x.toFixed(2);
type Ch = Record<string, number>;
const at = (scene: any, id: string, t: number) => lipsyncAt(scene, id, t) as { ch: Ch; jaw: number; on: number };

const cls: Record<string, number[]> = { func: [], weak: [], strong: [], syl: [] };
const played: Record<string, number[]> = { func: [], weak: [], strong: [], syl: [] };
const ratios: number[] = [];
let speechSecs = 0, nLip = 0;
const byShape: Record<string, number> = {};
const turns: Record<string, number> = { '0.08': 0, '0.15': 0, '0.25': 0, '0.4': 0 };
const jawVals: number[] = [];
const gap = { short: { n: 0, shut: 0, frames: 0, shutFrames: 0, runs: [] as number[], jaw: [] as number[] }, long: { n: 0, shut: 0, frames: 0, shutFrames: 0, runs: [] as number[], jaw: [] as number[] } };
let cornerKeys = 0, cornerSw = 0, phraseKeys = 0, phraseSw = 0, sideTravel = 0;
const MV = ['jawOpen', 'mouthClose', 'lipPucker', 'lipFunnel', 'lipTuckD', 'lipStretchL', 'upperLipRaiseL', 'lowerLipDepressL', 'lipCornerPullL', 'lipCornerPullR', 'lipCornerDepressL', 'tongueUp', 'mouthSide'];
const mv1: Ch = Object.fromEntries(MV.map((c) => [c, 0])), mv2: Ch = Object.fromEntries(MV.map((c) => [c, 0])), flick: Ch = Object.fromEntries(MV.map((c) => [c, 0]));
let frames = 0, tFlick = 0;
const ant: { form: number; jaw: number; s: string }[] = [];

for (const film of films) {
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  const scene = { timing } as any;
  const lines = (timing.lines ?? []) as any[];
  const who = [...new Set(lines.map((l) => l.speaker))] as string[];
  for (const id of who) {
    const tr = lipKeysOf(scene, id) as any;
    nLip += tr.lips.length;
    for (const k of tr.lips) { const s = (k.vowel ? 'v:' : 'c:') + k.shape; byShape[s] = (byShape[s] ?? 0) + 1; }
    // ---- accents
    const weakOf = new Map<any, boolean>();
    for (const k of tr.lips) if (k.vowel && k.jk) weakOf.set(k.jk, !!k.weak);
    const words = lines.filter((l) => l.speaker === id).flatMap((l) => l.words.map((w: any) => ({ ...w, line: l })));
    const perLine = new Map<any, number[]>();
    for (const k of tr.jaw) {
      const tv = k.tn + 0.04;
      const w = words.find((x: any) => tv >= x.t0 - 0.25 && tv <= x.t1 + 0.02);
      if (!w) continue;
      const bare = w.text.toLowerCase().replace(/[^a-z']/g, '');
      // (lips-r2 SYLLABIC: a syllabic consonant's beat is its own class, out of the line's ratio: the round-1 measures stand)
      if (k.syl) {
        cls.syl.push(k.J);
        let pk = 0;
        for (let t = k.tn - 0.02; t <= k.te + 0.03; t += 1 / 120) pk = Math.max(pk, at(scene, id, t).ch.jawOpen ?? 0);
        played.syl.push(pk);
        continue;
      }
      const c = FUNC.has(bare) ? 'func' : weakOf.get(k) ? 'weak' : 'strong';
      cls[c].push(k.J);
      let pk = 0;
      for (let t = k.tn - 0.02; t <= k.te + 0.03; t += 1 / 120) pk = Math.max(pk, at(scene, id, t).ch.jawOpen ?? 0);
      played[c].push(pk);
      if (!perLine.has(w.line)) perLine.set(w.line, []);
      perLine.get(w.line)!.push(k.J);
    }
    for (const js of perLine.values()) if (js.length >= 4) ratios.push(Math.max(...js) / pct(js, 0.5));
    // ---- corners: the research's count (a lead corner channel 0.2+) and every phrase's side by L - R
    {
      let last = 0, lastP = 0;
      for (const c of tr.corners) {
        if (c.ease[0] < 0.1) continue; // accents
        const ch = c.ch as Ch;
        const L = Object.keys(ch).some((k) => /lipCorner(Pull|Depress)L$/.test(k) && ch[k] >= 0.2), Rr = Object.keys(ch).some((k) => /lipCorner(Pull|Depress)R$/.test(k) && ch[k] >= 0.2);
        cornerKeys++;
        const side = L && !Rr ? 1 : Rr && !L ? -1 : 0;
        if (side && last && side !== last) cornerSw++;
        if (side) last = side;
        const d = ['lipCornerPull', 'lipCornerDepress', 'dimple'].reduce((s, n) => s + (ch[n + 'L'] ?? 0) - (ch[n + 'R'] ?? 0), 0) + 2 * (ch.mouthSide ?? 0);
        const sp = Math.abs(d) < 0.02 ? 0 : Math.sign(d);
        phraseKeys++;
        if (sp && lastP && sp !== lastP) phraseSw++;
        if (sp) lastP = sp;
      }
    }
    // ---- the lines' frames: jaw turns, moves, gaps
    for (const l of lines) {
      if (l.speaker !== id || !l.words?.length) continue;
      const t0 = l.words[0].t0, t1 = l.words[l.words.length - 1].t1;
      speechSecs += t1 - t0;
      const js: number[] = [];
      const seq: Ch[] = [];
      for (let f = Math.floor(t0 * FPS); f <= Math.ceil(t1 * FPS); f++) {
        const r = at(scene, id, f / FPS);
        js.push(r.ch.jawOpen ?? 0);
        jawVals.push(r.ch.jawOpen ?? 0);
        // (the corners' own mouthSide: lipsync adds SPEECH_SIDE's share by the jaw; the travel counts the whole channel)
        seq.push(Object.fromEntries(MV.map((c) => [c, r.ch[c] ?? 0])));
      }
      for (let i = 1; i < seq.length; i++) {
        frames++;
        sideTravel += Math.abs(seq[i].mouthSide - seq[i - 1].mouthSide);
        // (a visible tongue flick, pixar-face r10b's measure: tongueUp jumps over 0.3 in a frame with the jaw over 0.15)
        if (Math.abs(seq[i].tongueUp - seq[i - 1].tongueUp) > 0.3 && Math.max(seq[i].jawOpen, seq[i - 1].jawOpen) > 0.15) tFlick++;
        for (const c of MV) {
          const d = Math.abs(seq[i][c] - seq[i - 1][c]);
          if (d > 0.1) mv1[c]++;
          if (d > 0.2) mv2[c]++;
          // (a flick: 0.08+ one way, then 0.08+ back within two frames)
          if (i + 2 < seq.length) {
            const a = seq[i][c] - seq[i - 1][c];
            if (Math.abs(a) >= 0.08) {
              const b1 = seq[i + 1][c] - seq[i][c], b2 = seq[i + 2][c] - seq[i][c];
              if ((a > 0 && Math.min(b1, b2) <= -0.08) || (a < 0 && Math.max(b1, b2) >= 0.08)) flick[c]++;
            }
          }
        }
      }
      for (const th of Object.keys(turns)) {
        const h = Number(th);
        let dir = 0, ext = js[0];
        for (const v of js) {
          if (dir >= 0) { if (v > ext) ext = v; else if (ext - v >= h) { if (dir > 0) turns[th]++; dir = -1; ext = v; } }
          if (dir < 0) { if (v < ext) ext = v; else if (v - ext >= h) { turns[th]++; dir = 1; ext = v; } }
          if (dir === 0 && v - ext >= h) { dir = 1; ext = v; }
        }
      }
      // (pixar-lips r2: the words as the voice says them, WORD_SPAN's moves)
      const vs = l.chars ? voiceWordSpans(l) : l.words.map((w: any) => [w.t0, w.t1]);
      for (let i = 0; i + 1 < l.words.length; i++) {
        const a = vs[i][1], b = vs[i + 1][0], g = b - a;
        if (g < 0.2) continue;
        const s = g < 0.6 ? gap.short : gap.long;
        s.n++;
        let run = 0, best = 0;
        const jj: number[] = [];
        for (let t = a; t <= b; t += 1 / FPS) {
          s.frames++;
          const j = at(scene, id, t).ch.jawOpen ?? 0;
          jj.push(j);
          if (j < 0.03) { s.shutFrames++; run++; best = Math.max(best, run); } else run = 0;
        }
        s.jaw.push(pct(jj, 0.5));
        if (best > 0) { s.shut++; s.runs.push(best); }
      }
    }
    // ---- anticipation: a word after 0.25 s+ of silence that starts on M/B/P, F/V or W: its key (the consonant key whose sound
    // is the word's first letter), how long its shape forms (10% -> 90% of its most), and the open mouth before its sound
    // (jawOpen x (1 - mouthClose), from 0.15 s after the word before ends)
    {
      const ws = lines.filter((l) => l.speaker === id).flatMap((l) => l.words);
      for (let i = 0; i < ws.length; i++) {
        const prevEnd = i > 0 ? ws[i - 1].t1 : -Infinity;
        if (ws[i].t0 - prevEnd < 0.25) continue;
        const w = ws[i];
        const c0 = w.text.toLowerCase().replace(/[^a-z]/g, '')[0] ?? '';
        if (!'mbpfvw'.includes(c0) || /^wr/i.test(w.text.replace(/[^a-z]/gi, ''))) continue;
        // (the key of the word's first letter's kind, its sound nearest the word's start: the voice's fit moves a word up to 0.25 s)
        const kind = (x: any) => ('mbp'.includes(c0) ? x.close : 'fv'.includes(c0) ? x.shape === 'FV' : x.shape === 'W');
        const k = tr.lips.filter((x: any) => !x.vowel && x.snd !== undefined && Math.abs(x.snd - w.t0) < 0.25 && kind(x)).sort((x: any, y: any) => Math.abs(x.snd - w.t0) - Math.abs(y.snd - w.t0))[0];
        if (!k) continue;
        const chn = k.close ? 'mouthClose' : k.shape === 'FV' ? 'lipTuckD' : 'lipPucker';
        const a = Math.max(prevEnd + 0.02, k.snd - 0.4), b = k.snd + 0.04;
        const tr2: { t: number; v: number; o: number }[] = [];
        for (let t = a; t <= b; t += 1 / 240) { const r = at(scene, id, t); tr2.push({ t, v: r.ch[chn] ?? 0, o: (r.ch.jawOpen ?? 0) * (1 - Math.min(1, r.ch.mouthClose ?? 0)) }); }
        const pk = Math.max(...tr2.map((x) => x.v));
        if (pk < 0.2) continue;
        const t10 = tr2.find((x) => x.v >= 0.1 * pk)!.t, t90 = tr2.find((x) => x.v >= 0.9 * pk)!.t;
        const open = Math.max(0, ...tr2.filter((x) => x.t > prevEnd + 0.15 && x.t < k.snd - 0.01).map((x) => x.o));
        ant.push({ form: (t90 - t10) * FPS, jaw: open, s: `${film} ${id} ${w.t0.toFixed(2)} "${w.text}" ${k.shape}` });
      }
    }
  }
}
console.log(`films ${films.length}; speech ${speechSecs.toFixed(0)} s (each line's first word to its last); TOY_OFF=${process.env.TOY_OFF ?? ''}`);
console.log('== accents (L1): the jaw asks J');
for (const [c, a] of Object.entries(cls)) console.log(`  ${c.padEnd(7)} n=${String(a.length).padStart(4)} p25/p50/p75/p90 ${f2(pct(a, .25))}/${f2(pct(a, .5))}/${f2(pct(a, .75))}/${f2(pct(a, .9))}`);
console.log(`  strong/func median ${f2(pct(cls.strong, .5) / pct(cls.func, .5))}x, strong/weak ${f2(pct(cls.strong, .5) / pct(cls.weak, .5))}x`);
console.log(`  per line (4+ syllables): peak J / median J p10/p25/p50/p75 ${f2(pct(ratios, .1))}/${f2(pct(ratios, .25))}/${f2(pct(ratios, .5))}/${f2(pct(ratios, .75))} (n=${ratios.length})`);
console.log('== accents: the played jaw, its peak over each vowel');
for (const [c, a] of Object.entries(played)) console.log(`  ${c.padEnd(7)} p25/p50/p75 ${f2(pct(a, .25))}/${f2(pct(a, .5))}/${f2(pct(a, .75))}`);
console.log('== pauses (L2): gaps between words inside a line');
for (const [k, s] of Object.entries(gap)) console.log(`  ${k} (${k === 'short' ? '0.2-0.6' : '0.6+'} s): ${s.n}, shut (jaw < 0.03) a frame or more ${s.shut} (${f2(s.shut / Math.max(1, s.n))}); shut frames ${f2(s.shutFrames / Math.max(1, s.frames))}; longest run median ${pct(s.runs, .5) || 0} frames; the gap's median jaw p25/p50/p75 ${f2(pct(s.jaw, .25))}/${f2(pct(s.jaw, .5))}/${f2(pct(s.jaw, .75))}`);
console.log('== corners (L3)');
console.log(`  phrase keys ${cornerKeys}; side switches (a lead corner 0.2+) ${cornerSw}, ${f2(cornerSw / (speechSecs / 60))} a minute of speech`);
console.log(`  every phrase's side (L - R): switches ${phraseSw} of ${phraseKeys}, ${f2(phraseSw / (speechSecs / 60))} a minute; mouthSide travel ${f2(sideTravel / speechSecs)} a second of speech`);
console.log('== lip keys (L4)');
const L = (byShape['c:L'] ?? 0);
console.log(`  ${nLip} keys, ${f2(nLip / speechSecs)}/s; L keys ${L} (${(100 * L / nLip).toFixed(1)}%)`);
console.log('  ' + Object.entries(byShape).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
console.log(`== one-frame moves at 30 fps over ${frames} speech frames: > 0.1 / > 0.2 / flicks (0.08 there and back in 2 frames)`);
for (const c of MV) console.log(`  ${c.padEnd(18)} ${String(mv1[c]).padStart(5)} / ${String(mv2[c]).padStart(5)} / ${String(flick[c]).padStart(5)}`);
console.log(`  visible tongue flicks (tongueUp 0.3+ in a frame, the jaw over 0.15): ${tFlick}`);
console.log('== jaw');
for (const th of Object.keys(turns)) console.log(`  reversals >= ${th}: ${f2(turns[th] / speechSecs)}/s`);
console.log(`  jawOpen over speech frames p10/p50/p90/p99 ${f2(pct(jawVals, .1))}/${f2(pct(jawVals, .5))}/${f2(pct(jawVals, .9))}/${f2(pct(jawVals, .99))}; share < 0.03 ${f2(jawVals.filter((v) => v < 0.03).length / jawVals.length)}`);
console.log(`== anticipation (L9): ${ant.length} words after 0.25 s+ of silence starting on M/B/P, F/V or W`);
console.log(`  forms over (10% -> 90%, frames at 30 fps) p25/p50/p75 ${f2(pct(ant.map((x) => x.form), .25))}/${f2(pct(ant.map((x) => x.form), .5))}/${f2(pct(ant.map((x) => x.form), .75))}; the open mouth before its sound (jaw x (1 - mouthClose)) p50/p90 ${f2(pct(ant.map((x) => x.jaw), .5))}/${f2(pct(ant.map((x) => x.jaw), .9))}; over 0.1: ${ant.filter((x) => x.jaw > 0.1).length}`);
if (process.env.V) for (const x of ant.slice(0, Number(process.env.V))) console.log(`    ${x.s} form ${f2(x.form)} jaw ${f2(x.jaw)}`);
