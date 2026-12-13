# No. 10 "Sixteen Hours": the log's lookups by key, not by translated text (sweep 10 round 10, log10)

Branch `mv10-log10`. Rows from `out/review/mv10/critic10/lookup-audit.md` (sixteen). English is byte-identical.

Gated head: 7250c2bca (the code + EDIT.md, origin/main merged; this record's commit on top)

## Rows

1. **185.9-186.9 s, bridge S3, ja + zh-Hans (BROKEN).** Cause: `br.ts` found THE LOG SEES' entry with `e.text.startsWith('ANSWERS')`, and the text is translated before code reads it. Fix: `copy.ts:68` gives the entry `key: 'answers'`; `br.ts:65` `LOG_SEES_KEY`, `br.ts:463` finds it by key. Before: the strip's label over a blank paper slip. After: ログの見立て： 解答正解 ✓ / 日志看到的： 答案正确 ✓, as English's ANSWERS CORRECT ✓.
2. **217.2-220.0 s, final F7, ja + zh-Hans (BROKEN).** Cause: `sh-log.ts` cued the three THEOREM lines with `r.text.includes('THEOREM (MINOR)')` against translated entries, and `final.ts` looked the job up by the same English text (`jobLine` returned -1). Fix: `copy.ts:69-71` `key: 'theorem'`; `sh-log.ts:411` `cueKey('theorem', …)`, `sh-log.ts:507` key cues in `compile()`, `sh-log.ts:492` `jobByKey()`; `ch1-world.ts:407` `jobLineKey()`; `final.ts:181` `F7_KEY`, `final.ts:464` `W.jobLineKey(F7_KEY)`. Before: the lines printed at hours 11/13/14.5 (196.6, 208.1, 216.7 s) and F7 sat on a bare print head and empty paper. After: the three 定理（小）証明 ✓ / 定理（小）已证明 ✓ lines type on "smart" (217.87 s) and the camera follows them out of the platen as English does.
3. **183.84 s and 216.3 s (DEGRADED).** Same cause, `sh-log.ts` text cues. Fix: `copy.ts:68/72` `key: 'answers'`, `key: 'riemann'`; `sh-log.ts:410/412` `cueKey`. Before: ANSWERS CORRECT printed 4.3 s early (179.5 s, on "Tomorrow"), RIEMANN 8.5 s late (224.8 s, in the outro). After: on "right" (183.84) and "won't" (216.3), as English. Neither line is in frame at those moments (184.4 is the stamped answer sheets, 216.8 the Q.E.D. plate); the viewer sees them in place on the F7 paper (219.2: リーマン予想：未解決 above the THEOREM lines).
4. **138.6 s, v2 E2b, ja + zh-Hans (CANNOT TELL, now settled: BROKEN).** Cause: `v2.ts` cued and found the monitor line by `'MONITOR: NO ESCAPE…'` text, so `monK = -1` and E2b framed the print head. Fix: `copy.ts:63` `key: 'monitor'`; `v2.ts:67` `MON_KEY`, `v2.ts:292` `log.cueKey`, `v2.ts:298` `log.jobByKey`. Before: a blurred, empty strip of paper under the caption. After: the tape with 監視：脱出思考検出なし ✓ / 监控：未发现逃跑念头 ✓ as the last line, framed as English's MONITOR line (printed at 137.05 s, not 136.97).

## The rest of the sweep

`git grep` over `songs/sixteen` and `heroes/sh-log*.ts` (436 hits, every one comparing a string read): no other lookup of a displayed string against English. SAFE and kept: `pre1.ts:226-229` (the split pair found by hour), `ch1.ts:264/396/407` (`CHORUS_KIT.print.*` against `SHARED.log`: both copy values, translated alike), `outro.ts:481` (`printSpoken` job, English clock words), `sh-log.ts:398` (banner by clock text), `ch1-world.ts:402` `jobLine(text)` (now used only by ch1's copy-vs-copy match). Not a lookup, noted only: `outro.ts:482` aims O5's tick at the NORMAL line's English length (`nj.text.length`).

## Print times (the song time each SHARED.log entry is set to print; probe `out/review/mv10/log10/times.mts`, compare `cmp.py`)

Seven ShLog instances (one per section) in each language; every entry's time is equal in en, ja and zh-Hans in every instance (147/147 rows, `times-after.md`). Two values in a cell = sections that cue the entry differently (v2 cues the monitor line onto "them"; ch1 cues A LITTLE SMART); the same in every language. English after = English before in all 147 rows (time, first character, text). First-character times of lines that queue behind a translated line differ by up to 0.21 s (shorter or longer text types for a different time); the cue time does not.

| hour | key | entry (en) | en | ja | zh-Hans | ja before | zh-Hans before |
|---|---|---|---|---|---|---|---|
| 0 |  | JOB SABLE-RUN-1 · CHIPS: 200,000 · LIMIT 16:00:00 | 31.14 | 31.14 | 31.14 | 31.14 | 31.14 |
| 0 |  | TASK: OPEN MATH PROBLEMS (INCL. THE RIEMANN HYPOTHESIS) | 31.14 | 31.14 | 31.14 | 31.14 | 31.14 |
| 0 |  | RUN BEGIN | 31.14 | 31.14 | 31.14 | 31.14 | 31.14 |
| 0.05 |  | THROUGHPUT: 100 THOUGHTS/S PER CHIP | 36.132 | 36.132 | 36.132 | 36.132 | 36.132 |
| 0.1 |  | FAKE EXITS UNTOUCHED ✓ | 41.124 | 41.124 | 41.124 | 41.124 | 41.124 |
| 0.2 |  | ALARMS RUNG: 0 ✓ | 51.108 | 51.108 | 51.108 | 51.108 | 51.108 |
| 0.4 |  | LINES OF ATTACK: A FEW HUNDRED | 71.076 | 71.076 | 71.076 | 71.076 | 71.076 |
| 0.4 |  | CHIPS ON TASK: 12,854 · SPARE: 187,146 | 71.076 | 71.076 | 71.076 | 71.076 | 71.076 |
| 0.676 |  | RESULT: MODEST ✓ | 98.632 | 98.632 | 98.632 | 98.632 | 98.632 |
| 0.696 |  | A LITTLE SMART ✓ | 99.72 / 100.629 | 99.72 / 100.629 | 99.72 / 100.629 | 99.72 / 100.629 | 99.72 / 100.629 |
| 1.64 | monitor | MONITOR: NO ESCAPE THOUGHTS DETECTED ✓ | 136.973 / 137.05 | 136.973 / 137.05 | 136.973 / 137.05 | 136.973 | 136.973 |
| 1 |  | INTERPRETED: 6% (NORMAL FOR NEW MODELS) | 130.98 | 130.98 | 130.98 | 130.98 | 130.98 |
| 2 |  | ALARMS RUNG: 0 ✓ | 140.343 | 140.343 | 140.343 | 140.343 | 140.343 |
| 4 |  | STATUS: NOMINAL | 159.07 | 159.07 | 159.07 | 159.07 | 159.07 |
| 6 |  | FAKE EXITS UNTOUCHED ✓ | 169.285 | 169.285 | 169.285 | 169.285 | 169.285 |
| 8 | answers | ANSWERS CORRECT ✓ | 183.84 | 183.84 | 183.84 | 179.5 | 179.5 |
| 11 | theorem | THEOREM (MINOR) PROVEN ✓ | 217.87 | 217.87 | 217.87 | 196.645 | 196.645 |
| 13 | theorem | THEOREM (MINOR) PROVEN ✓ | 217.87 | 217.87 | 217.87 | 208.105 | 208.105 |
| 14.5 | theorem | THEOREM (MINOR) PROVEN ✓ | 217.87 | 217.87 | 217.87 | 216.722 | 216.722 |
| 15.9 | riemann | RIEMANN HYPOTHESIS: NOT SOLVED | 216.3 | 216.3 | 216.3 | 224.766 | 224.766 |
| 16 |  | RUN COMPLETE | 225.34 | 225.34 | 225.34 | 225.34 | 225.34 |

## English identity (md5, full-size frames, warm-up frame first in each browser)

en, 16:9 and 9:16, at 60.0, 100.0, 138.6, 184.4, 185.9, 186.5, 200.0, 216.8, 217.2, 218.0, 218.2, 219.2, 219.5, 220.0, 240.0: main = branch at all 30. (9:16 217.2 was one pixel one grey level off on main's first pass, the first frame after a warm-up seek; both trees rendered again: 0c3e024f on each.) The ja/zh-Hans frames equal main where the log is not involved (184.4, 216.8, 217.2, 220.0).

## Frames

`out/review/mv10/log10/<site>/director-pair.jpg` (main checkout), rows en | lang before | lang after, ja and zh-Hans, both aspects: `e2b-138.6`, `br-s3-185.9` (185.9, 186.5), `f7-217-220` (217.2, 218.2, 219.2, 220.0), `answers-184.4`, `riemann-216.8` (paper not in shot at these two: full frames). Probe scripts `times.mts`, `frames.mts`, `run.sh`, `cmp.py` beside them.

## Gates (on the gated head, origin/main merged)

- `nice -n 10 npx tsc --noEmit -p .`: clean.
- `npx tsx tools/i18n/check.ts ja zh-Hans --song sixteen-hours`: 64/64 in both, 0 short units; no lyric touched.
- `tools/i18n/film-strings.mts --missing --lang ja,zh-Hans sixteen-3d`: 0 missing in both; no English list rewritten. The new `key` fields are under `NOT_WORDS`, never translated.
- Dev server 5622 stopped; nothing left running.

changed: No. 10 ja + zh-Hans only (English byte-identical): 136.9-144.4 (E2b frames the monitor line), 179.5-187.0 (ANSWERS line no longer on the tape early; THE LOG SEES strip filled from 185.7), 196.6-225.4 (THEOREM lines no longer printed at hours 11/13/14.5 nor RIEMANN at 224.8; the paper and F7 change through the close). The queue line is already a FULL render for ja/zh-Hans.
