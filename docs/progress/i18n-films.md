# On-screen words in other languages (branch i18n-films)

The user's note (2026-11-06): "Translations for Japanese and Chinese should translate all the text in the music videos from English to Japanese and Chinese, not just the spoken words... get ready to do this in an extensible way so we can easily add other languages as well without sacrificing quality anywhere". And: playback must be flawless everywhere (AirPlay, HDMI, poor hardware).

## RESUME HERE

**Merged to main:** the core, both tools, the release scripts, the site path, the add-a-language doc, trailer plates per language, the English lists with scans of all 19 films, and both languages' tables.

**How films go out now:** through mv8-release's daemon, not by hand: append `<NN> <sha> ja zh-Hans` to `out/queue/rolling.txt` (`tools/mvqa/rolling.sh`, which runs `tools/mvqa/patchrelease.sh` with `LANG_CUT`, including the gate). `tools/i18n/langrelease.sh` is the whole-language alternative, on the same paths.

**Next, in order:**
1. Watch `out/queue/rolling.log` for the first language job: `13 30f7ab6bb ja zh-Hans`.
2. Audit the remaining films and fix what they find:
   `npx vite --config tools/i18n/vite.norld.config.ts --port <port> --strictPort --host 127.0.0.1`
   `nice -n 10 npx tsx tools/i18n/film-audit.mts --lang zh-Hans --video try-3d --step 2 --base http://127.0.0.1:<port>`
   Read `out/i18n/audit/<lang>/<video>/report.json` and the `sheet-*.jpg` beside it.
3. After film branches merge: `npx tsx tools/i18n/film-strings.mts --missing` lists what translators still have to do.
4. Rebuild the trailer in both languages (`tools/trailer/README.md`); plates now render with `?lang`.

**Not yet proven:** `langrelease.sh`'s final form has had only a syntax check, plus one earlier slice run on the older layout. No whole film has been rendered in a language until the job above finishes.

**Gated head:** see the English check below.

## How it works

One fully rendered film per language, from one render switch: `?lang=<id>` on the studio page. Code: `src/cinema/kit/i18n.ts`. Adding a language: `docs/i18n-add-a-language.md`.

- **copy.ts:** the Vite plugin `tools/i18n/vite-film-copy.ts` adds `X = __localize(X, 'folder/X')` to each export without editing the files. Lookups there match exactly, so code ids stay safe; fields like `id`, `src`, `art` and `icon` are skipped (`NOT_WORDS`).
- **Draw time:** `fillText`, `strokeText`, `measureText`, `text3d` and `setText` swap what's in the table, case aside. Strings holding a Latin word that aren't translated go to `window.__i18nLeft`.
- **Faces:** the `font` setter appends the language's faces, italics go upright, and letter spacing is scaled where it's set (Chrome's getter answers "" inside a `save()`, so a draw can't read it). 3D text takes a static face when the string is in the script. Fonts are in `public/.cache/i18n-fonts/` (`tools/i18n/fonts.py`, needs `out/i18n/venv`).
- **Lyrics:** `song.ts` gives `drawLyrics` a clock with the language's lines. The sections' clock stays English, so hits still land. Same placement as the live overlay: on five hopes lines the rows matched in position and size, apart from tracking the test page itself scaled.
- **Fixed alphabets and letterforms,** all gated off in English:
  - `heroes/flapboard.ts`'s drum grows by the film's own characters (`filmChars()`).
  - `heroes/blocktype.ts` (3D letters cut from a font file) takes the language's face for characters the font lacks.
  - `STROKE_FONT` (`heroes/sh-trails.ts`: pen, stitch, neon and light lettering in Nos. 10, 13, 15, 16, 17, 19 and others) traces a missing character's centre lines from the language's face (`kit/strokes.ts`).
  - The quiz's bulb logo takes five space-separated pieces, or cuts a translation by character.
- **Wrapping:** a phrase of 12 characters or more gets break marks at the source (`breakMarks`), because many layouts wrap with their own `split(' ')`. Marks are measured and drawn as nothing.
- **Servers:** the release servers are dev servers (`releasesome.sh`, `clean.sh`, `langrelease.sh`), so the plugin runs. It's a no-op in English. A build also carries it, but that path hasn't been run.
- **Site:** `src/i18n/film-revs.json` holds each language's Pages project and each film's rev. `Player.tsx` plays that film with nothing over it, then falls back to the clean cut with live lyrics, then English. Checked in a headless browser with a local folder: the language film played with no overlay canvases, and a missing folder fell back with the overlay.

## Paths (agreed with mv8-release)

- Masters: `out/i18n/masters/<lang>/<id>-<WxH>.mp4`.
- Site root: `out/i18n/sites/<lang>/<id>/<rev>/{landscape,portrait}/master.m3u8`.
- Project: `iabied-films-<lang lowercased>`.
- Table: `src/i18n/film-revs.json`.
- Page params: `&lang=<lang>`, plus `&spp=3` for No. 02 in every language.
- `out/release/mv/packs.tsv` records which masters each rev came from, so later patches via `tools/mvqa/patchrelease.sh LANG_CUT=<lang>` stay small.

## English check

`bash tools/i18n/english-same.sh <this server> <base server> <video> <times> [WxH]` compares pixels against a server of the base commit.

| Film | Size | Result |
|---|---|---|
| hopes-3d | 1920x1080 | 7 frames identical |
| easy-3d | 1920x1080 | 6 frames identical (flapboard changed) |
| grown-3d | 1080x1920 | 7 of 8 identical on the first run; 60 s differed at PSNR 96.7 dB, then matched on a re-run (treated as GPU noise) |
| try-3d | 1080x1920 | 3 frames identical |
| pc-3d | 1920x1080 | 3 frames identical |

These ran before the last kit edits (`filmLine`, the GlyphRun change). Re-run on the final head.

## Audit status

Main plus these fixes, both languages, `film-audit.mts --cheap` at 2 s steps in both aspects (words and overflows only, no sheets). Sheets or frames read at full or near-full size for Nos. 01, 03, 05, 09, 12, 13, 17, 18, 19.

Audited in both languages: Nos. 03, 05, 08, 09, 12, 13, 15, 16, 17, 19. Their last results, before the final fixes (which target these and haven't all been re-audited): No. 09 had hundreds of atlas overflows and two strings since fixed; Nos. 15 and 16 (ja) had a few label overflows, since allowed to go smaller; No. 08 passes in Chinese after the condensing fix (4 s steps); the rest were clean.

**Not audited on the current code: Nos. 01, 02, 04, 06, 07, 10, 11, 14, 18** (an older Chinese sweep covered most of them, with a few overflows and table gaps). The release's gate audits each film anyway; by hand:
`nice -n 10 npx tsx tools/i18n/film-audit.mts --lang ja --video gold-3d --step 2 --cheap --base http://127.0.0.1:<port>`

No. 03's typewriter types English on purpose: "Once upon a ti" and the letter numbers (A=1, "Once" = 15 14 3) explain tokens with Latin letters, and the tables keep them. The read-along carries the meaning.

## Blank plate in No. 13

An empty lyric plate shows at 20.0 s in English, Japanese and Chinese, so it isn't a translation problem. It's for No. 13's owner.

## Real-table check

`zh-Hans` First Try, the translator's table, audited at 1 s in both aspects: no overflows, no tofu. It fails only on strings the table doesn't have yet, because it was written before the scans landed (10 drawn strings, for example "II.", "CAUSE: {s}"). One sheet read: stamps, counters, notes and read-along all in Chinese.

## Film code

Tables can't fix these. `npx tsx tools/i18n/film-strings.mts --report` lists candidates by film.

- **Hero type drawn from the English clock:** use `filmLine(line)` from `kit/i18n.ts` where the hero prints a line (it returns the language's text and timed words, and the line unchanged in English). Confirmed in the code: hopes `v1.ts:239` into `hc-letter`, which shows on the proposition card ("OH, SURELY IT WILL NEED US..."). The report's `lyric` entries in other films are candidates, not confirmed.
- **Logic on a copy string:** hopes `v4-set.ts:179` strips `CHORUS.copeNo(k)` with a regex, so in Japanese the card reads "PROPOSITION No. 命題第5号". Pass `k + 5`.
- **Fixed-cell layouts:** No. 01's `monoWords` and `everyone` / `dies` sit at set cells; check them on the sheets with real words. Hopes' `handwrite` is glyph by glyph in a fixed box, and long translations can run off the card (the gate reports it).
- **Decorative Latin left on purpose:** alphabets and riffles (grown's DNA letters, `losscape`, try's riffle, life's sampler). These go in `keep` if they trip the gate.

Elsewhere on the site, posters and programme tiles still show English words.

## Limits

- Right-to-left scripts aren't supported.
- Scans and the release's gate step at 1 s, so text on screen for less can be missed.
- An audit pass doesn't prove the type looks right: read the sheets.
