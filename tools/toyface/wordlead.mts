// npx tsx tools/toyface/wordlead.mts <tree> [films...]   (anim-r3 lips3, 2026-11-14; no browser; ffmpeg)
// Ours measured the way tools/toyface/refmouth.py stats measures the studio shots (docs/research/lipsync-pro.md L0), on the
// films' 30 fps frame grid (a frame's time is its first instant) against each line's clean voice at its true placement
// (voicemap.mts 'offset'). Every lead is sound time minus picture time: positive means the picture is early.
//   CLOSE  every M/B/P closure key inside a phrase: the first shut frame (mouthClose >= 0.9) before the closure's sound (the
//          steepest drop of the voice's 1 kHz+ loudness within 0.1 s of the key's sound), and the first open frame against
//          the release (the steepest rise after it)
//   PEAK   every primary-stressed vowel: the middle of the played jaw's plateau (the run of frames at its top level, the
//          labels' five levels, higher than both neighbours) before the voice's loudest moment in the vowel's span
//   WORD   every word's first vowel: the played jaw's half-way rise into it against the voice's vowel onset (where the
//          0.75-3 kHz band comes within WORD.db of the vowel's peak: a nasal's or an l's murmur before a vowel stays under
//          it). Prints the median (the lead) and every word more than OUT frames (2) from it either way: OUT=n, V=1 lists them
// TOY_OFF / TOY_STUDIOLEAD as lipsync.ts.
import { readFileSync, readdirSync } from 'node:fs';
import { voiceOf } from './voicemap.mts';
const R = process.argv[2].replace(/\/$/, '');
const filmsA = process.argv.slice(3);
const { lipsyncAt, lipKeysOf } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = filmsA.length ? filmsA : readdirSync(R + '/public/show/timing').filter((f) => /^book-\d/.test(f)).map((f) => f.replace(/\.json$/, ''));
const FPS = 30, HOP = 80, WIN = 256, SR = 16000, OUT = Number(process.env.OUT ?? 2);
const WORD = { db: 18, back: 0.2, rise: 8 };
const LEADP = process.env.TOY_STUDIOLEAD !== undefined ? Number(process.env.TOY_STUDIOLEAD) : (process.env.TOY_OFF ?? '').split(',').includes('studio') ? 0 : 0.033;
const biquad = (x: Float64Array, b0: number, b1: number, b2: number, a1: number, a2: number) => {
  const y = new Float64Array(x.length);
  for (let n = 0; n < x.length; n++) y[n] = b0 * x[n] + b1 * (x[n - 1] ?? 0) + b2 * (x[n - 2] ?? 0) - a1 * (y[n - 1] ?? 0) - a2 * (y[n - 2] ?? 0);
  return y;
};
const band = (x: Float64Array, f0: number, q: number) => { const w = (2 * Math.PI * f0) / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al; return biquad(x, al / a0, 0, -al / a0, (-2 * Math.cos(w)) / a0, (1 - al) / a0); };
const high = (x: Float64Array, f0: number) => { const w = (2 * Math.PI * f0) / SR, al = Math.sin(w) / (2 * 0.707), c = Math.cos(w), a0 = 1 + al; return biquad(x, (1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - al) / a0); };
const dbOf = (x: Float64Array) => { const nF = Math.max(0, Math.floor((x.length - WIN) / HOP)), d = new Float64Array(nF); for (let f = 0; f < nF; f++) { let s = 0; for (let k = f * HOP; k < f * HOP + WIN; k++) s += x[k] * x[k]; d[f] = 20 * Math.log10(Math.sqrt(s / WIN) + 1e-9); } return d; };
const med = (a: number[]) => { const s = [...a].sort((p, q) => p - q); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
const qt = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const ms = (a: number[]) => `n ${a.length}: ${(med(a) * 1000).toFixed(0)} ms (${(qt(a, 0.25) * 1000).toFixed(0)}..${(qt(a, 0.75) * 1000).toFixed(0)}) = ${(med(a) * FPS).toFixed(2)} f`;
const level = (jaw: number, close: number) => (close >= 0.9 || jaw < 0.04 ? 0 : jaw < 0.2 ? 1 : jaw < 0.45 ? 2 : jaw < 0.75 ? 3 : 4);
const clBP: number[] = [], clM: number[] = [], opBP: number[] = [], opM: number[] = [], hold: number[] = [], peak: number[] = [], plat: number[] = [];
const words: { film: string; who: string; t: number; w: string; lead: number; gap: number }[] = [];
for (const film of films) {
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  const scene = { timing } as any;
  const played = new Map<string, Map<number, { jaw: number; close: number }>>();
  const at = (who: string, k: number) => { let m = played.get(who); if (!m) played.set(who, (m = new Map())); let v = m.get(k); if (!v) { const r = lipsyncAt(scene, who, k / FPS).ch as Record<string, number>; m.set(k, (v = { jaw: r.jawOpen ?? 0, close: r.mouthClose ?? 0 })); } return v; };
  const keys = new Map<string, any>();
  for (const l of timing.lines ?? []) {
    const v = voiceOf(R, l, 'offset');
    if (!v || !l.chars) continue;
    const x = Float64Array.from(v.x, (s) => s / 32768);
    const db = dbOf(x), hi = dbOf(high(x, 1000)), mid = dbOf(band(band(x, 1500, 0.7), 1500, 0.7));
    const fOf = (t: number) => Math.round((v.toClip(t) - WIN / 2 / SR) / (HOP / SR));
    const off = l.t0 - v.toClip(l.t0), tOf = (f: number) => (f * HOP + WIN / 2) / SR + off;
    const g = (a: Float64Array, f: number) => a[Math.max(0, Math.min(a.length - 1, f))] ?? -180;
    const loud = qt([...db], 0.9), midLoud = qt([...mid], 0.9);
    const who: string = l.speaker;
    let tr = keys.get(who); if (!tr) keys.set(who, (tr = lipKeysOf(scene, who)));
    const steep = (a: Float64Array, t0: number, t1: number, sign: number, min: number) => { let best = -1, bv = min; for (let f = fOf(t0); f <= fOf(t1); f++) { const d = sign * (g(a, f + 2) - g(a, f - 2)); if (d > bv) (bv = d), (best = f); } return best < 0 ? null : tOf(best); };
    // CLOSE
    for (const k of tr.lips) {
      if (!k.close || k.shape !== 'MBP') continue;
      const snd = k.snd ?? k.t0 + 0.045;
      if (snd < l.t0 - 0.05 || snd > l.t1 + 0.05) continue;
      let ci = -1;
      for (let i = 0; i < l.chars.text.length; i++) if (/[bpm]/i.test(l.chars.text[i]) && Math.abs(l.chars.t0[i] - snd) < 0.25 && (ci < 0 || Math.abs(l.chars.t0[i] - snd) < Math.abs(l.chars.t0[ci] - snd))) ci = i;
      if (ci < 0) continue;
      const isM = /m/i.test(l.chars.text[ci]);
      const cl = steep(hi, snd - 0.1, snd + 0.08, -1, 6);
      if (cl === null) continue;
      let before = -180; for (let f = fOf(cl - 0.25); f <= fOf(cl - 0.03); f++) before = Math.max(before, g(db, f));
      if (before < loud - 20) continue; // after a silence: not a mid-phrase closure
      const rel = steep(hi, cl + 0.02, cl + 0.25, 1, 6);
      const k0 = Math.floor((cl - 0.3) * FPS), k1 = Math.ceil(((rel ?? cl + 0.12) + 0.06) * FPS);
      const runs: [number, number][] = [];
      for (let q = k0; q <= k1; q++) if (at(who, q).close >= 0.9) { if (runs.length && runs[runs.length - 1][1] === q - 1) runs[runs.length - 1][1] = q; else runs.push([q, q]); }
      if (!runs.length) continue;
      const anchor = (rel ?? cl + 0.06) * FPS;
      const r = runs.sort((p, q) => Math.abs((p[0] + p[1]) / 2 - anchor) - Math.abs((q[0] + q[1]) / 2 - anchor))[0];
      if (r[0] === k0) continue;
      (isM ? clM : clBP).push(cl - r[0] / FPS);
      if (rel !== null) (isM ? opM : opBP).push((r[1] + 1) / FPS - rel);
      hold.push(r[1] - r[0] + 1);
    }
    // PEAK and WORD
    const wordOf = (t: number) => l.words.find((w: any) => t >= w.t0 - 0.12 && t <= w.t1 + 0.05) ?? l.words.reduce((p: any, w: any) => (Math.abs((w.t0 + w.t1) / 2 - t) < Math.abs((p.t0 + p.t1) / 2 - t) ? w : p), l.words[0]);
    const seen = new Set<any>();
    for (const j of tr.jaw) {
      if (j.syl) continue;
      const s0 = j.tn + 0.04, s1 = Math.max(j.te + 0.04, s0 + 0.03);
      if (s0 < l.t0 - 0.05 || s0 > l.t1 + 0.05) continue;
      let fl = fOf(s0 - 0.02); for (let f = fl; f <= fOf(s1 + 0.02); f++) if (g(db, f) > g(db, fl)) fl = f;
      if (g(db, fl) < loud - 25) continue;
      const tLoud = tOf(fl);
      const ka = Math.floor((s0 - 0.25) * FPS), kb = Math.ceil((s1 + 0.1) * FPS);
      if (j.prim) {
        const lv: number[] = []; for (let q = ka - 1; q <= kb + 1; q++) lv.push(level(at(who, q).jaw, at(who, q).close));
        let best: { L: number; tc: number; n: number } | null = null;
        for (let a = 1; a < lv.length - 1; ) { let b = a; while (b + 1 < lv.length - 1 && lv[b + 1] === lv[a]) b++; if (lv[a] >= 1 && lv[a - 1] < lv[a] && lv[b + 1] < lv[a]) { const tc = (ka - 1 + (a + b) / 2) / FPS; if (!best || lv[a] > best.L || (lv[a] === best.L && Math.abs(tc - tLoud) < Math.abs(best.tc - tLoud))) best = { L: lv[a], tc, n: b - a + 1 }; } a = b + 1; }
        if (best) peak.push(tLoud - best.tc), plat.push(best.n);
      }
      // WORD: the word's first vowel only
      const w = wordOf(s0);
      if (!w || seen.has(w)) continue;
      seen.add(w);
      // the voice's vowel onset: the steep rise of the band (WORD.rise dB over 20 ms, into a real vowel) nearest the vowel's
      // start as the mouth has it
      let von = NaN;
      for (let f = fOf(s0 - WORD.back); f <= fOf(s1 + 0.1); f++) {
        const d = g(mid, f + 2) - g(mid, f - 2);
        if (d < WORD.rise || d < g(mid, f + 3) - g(mid, f - 1) || d <= g(mid, f + 1) - g(mid, f - 3)) continue;
        if (Math.max(g(mid, f + 4), g(mid, f + 8)) < midLoud - WORD.db) continue;
        if (!(Math.abs(tOf(f) - s0) >= Math.abs(von - s0))) von = tOf(f);
      }
      if (!Number.isFinite(von)) continue; // no onset: the vowel runs on from the sound before
      // the mouth's: back from the played jaw's top in the vowel's hold to half way down to the trough before it
      const pa = Math.floor((j.tn - LEADP - 0.02) * FPS), pb = Math.ceil((j.te - LEADP + 0.05) * FPS);
      let kp = pa; for (let q = pa; q <= pb; q++) if (at(who, q).jaw > at(who, kp).jaw) kp = q;
      let kt = kp; while (kp - kt < 8 && at(who, kt - 1).jaw < at(who, kt).jaw - 0.003) kt--;
      const top = at(who, kp).jaw, lo = at(who, kt).jaw;
      if (top - lo < 0.1) continue;
      const half = lo + (top - lo) / 2;
      let kh = kp; while (kh > kt && at(who, kh - 1).jaw >= half) kh--;
      const a0 = at(who, kh - 1).jaw, a1 = at(who, kh).jaw, mon = (kh - 1 + (a1 > a0 ? (half - a0) / (a1 - a0) : 1)) / FPS;
      const wi = l.words.indexOf(w);
      words.push({ film, who, t: von, w: w.text, lead: von - mon, gap: wi > 0 ? w.t0 - l.words[wi - 1].t1 : 9 });
    }
  }
}
console.log(`CLOSE B/P first shut frame before the closure's sound: ${ms(clBP)}`);
console.log(`CLOSE B/P first open frame after the release (+ = after it): ${ms(opBP)}`);
console.log(`CLOSE M first shut frame before the murmur: ${ms(clM)}; first open frame after the release: ${ms(opM)}`);
console.log(`CLOSE hold: n ${hold.length}: ${med(hold)} frames`);
console.log(`PEAK opening's plateau middle before the stressed vowel's loudest moment: ${ms(peak)}; plateau ${med(plat)} frames`);
const wl = words.map((w) => w.lead), wm = med(wl);
const outl = words.filter((w) => Math.abs(w.lead - wm) > OUT / FPS);
console.log(`WORD vowel onset, the voice's less the mouth's: ${ms(wl)}; more than ${OUT} frames from the median: ${outl.length} of ${words.length} (early ${outl.filter((w) => w.lead > wm).length}, late ${outl.filter((w) => w.lead < wm).length}); over 3 frames: ${words.filter((w) => Math.abs(w.lead - wm) > 3 / FPS).length}`);
console.log(`WORD after a pause of 0.15 s or more: ${ms(words.filter((w) => w.gap >= 0.15).map((w) => w.lead))}; inside a phrase: ${ms(words.filter((w) => w.gap < 0.15).map((w) => w.lead))}`);
const WS = new Set((process.env.WORDS ?? '').split(',').filter(Boolean));
for (const w of words) if (WS.has(w.w.replace(/[^A-Za-z']/g, ''))) console.log(`  [${w.film} ${w.t.toFixed(2)} ${w.who} "${w.w}" ${((w.lead - wm) * FPS).toFixed(1)} f]`);
if (process.env.V) for (const w of outl.sort((p, q) => Math.abs(q.lead - wm) - Math.abs(p.lead - wm))) console.log(`  ${w.film} ${w.t.toFixed(2)} ${w.who} "${w.w}" ${((w.lead - wm) * FPS).toFixed(1)} f`);
