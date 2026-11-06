# Adding a language to the films

Adding a language never edits film code. Each film is rendered whole in the language, with every word on screen and the read-along burned in, so it plays with nothing drawn over it on AirPlay, HDMI, a phone's own full-screen player and slow machines.

Korean (`ko`) is the example below. Run commands from a worktree with assets linked (`tools/dev/filmtree.sh`).

## 1. Register it

In `src/i18n/langs.ts`, add an entry to `LANGS`:
- `id`, `label`, and `css` (the Google Fonts stylesheet the site uses for its own text).
- `families`: each film font (Fraunces, Big Shoulders Display, Martian Mono, Inter Tight) -> its fallback list.
- `upright: true` if the script has no italics.
- `film`: the faces and habits for rendering:
  - A solid script (no spaces between words, like Japanese and Chinese): `film: filmFaces(['Noto Sans KR', 'NotoSansKR'], ['Noto Serif KR', 'NotoSerifKR'])`, which sets `solid: true` and `tracking: 0.12`.
  - A Latin-script language (Spanish, say): leave `families` and `film` out if the film fonts cover its accents. Text then wraps at spaces as in English, and tracking stays. Check the accents with the audit's sheets.
  - Korean has word spaces, so write out its `film` with `solid: false` and its own `tracking`.

Right-to-left scripts aren't supported yet: canvases, wrapping and alignment would need work first.

## 2. Fonts

Add the families to `FAMILIES` and `FACES` in `tools/i18n/fonts.py`, then fetch them. They land in `public/.cache/i18n-fonts/` (gitignored; every worktree links it):

```
python3 -m venv out/i18n/venv && out/i18n/venv/bin/pip install fonttools   # once per machine
out/i18n/venv/bin/python tools/i18n/fonts.py ko
```

## 3. Translate

Read `docs/i18n/glossary.md` first and add a column for the language.

| What | Where | How to start and check |
|---|---|---|
| Read-along lyrics | `public/lyrics/ko/<song>.json` | `python3 tools/i18n/skeleton.py ko`, format in `public/lyrics/README.md`, `npx tsx tools/i18n/check.ts ko` |
| Scene subtitles | `public/show/subtitles/ko/` | its `README.md`, `npx tsx tools/i18n/subs-check.ts` |
| The site's interface | `src/site/copy/lang/ko/` | `npx tsx tools/i18n/ui-skeleton.ts ko` |
| Song notes | `src/site/copy/lang/ko/songs/` | `npx tsx tools/i18n/notes-check.ts ko --skeleton` |
| Words on screen in the films | `public/i18n/films/ko/<song>.json` | below |

**The film tables.** Translators work from `public/i18n/films/en/<song>.json`, which lists each string with where it shows and how much room it has. Refresh those lists when films change:

```
npx tsx tools/i18n/film-strings.mts --static                                   # copy.ts only, instant
npx tsx tools/i18n/film-strings.mts --scan --base http://127.0.0.1:<port>      # plays each film at low size, adds what's really drawn
```

The table format:

```json
{ "lang": "ko", "song": "hopes-and-copes",
  "strings": { "THE MACHINE": "...", "No. {n}": "...{n}...", "From: {s}": "...{s}" },
  "keep": ["Sable"] }
```

- `{n}` matches a run of digits. `{s}` matches any text, which is translated too if it's in the table. A translation can reorder them with `{1}`, `{2}`.
- In a solid script, a space marks an allowed line break and is drawn as nothing.
- `keep` lists strings or Latin words to leave alone.
- Words every film shares go in `public/i18n/films/ko/_common.json`. A film's own table wins over it.

## 4. Audit (the gate)

Start a server that never reloads, then audit each film:

```
npx vite --config tools/i18n/vite.norld.config.ts --port <port> --strictPort --host 127.0.0.1
npx tsx tools/i18n/film-audit.mts --lang ko --video hopes-3d --base http://127.0.0.1:<port>
```

It plays the film in both aspects and exits 1 on any of these: English left on screen, a drawn string with no translation, lost `{n}` or `{s}`, a character missing from the faces, or text that overflows. It writes `out/i18n/audit/ko/<video>/report.json` and contact sheets. **Read the sheets**: a passing gate doesn't mean the type looks right.

## 5. Render and package

```
SHA=<the film release's commit> bash tools/i18n/langrelease.sh ko <song id> [<song id> ...]
SHA=<...> ALL=1 bash tools/i18n/langrelease.sh ko     # every song with a table
```

It's resumable: rerun it and finished steps are skipped. A film's release settings carry over as `SPP_and_yet=3`.

Output: masters in `out/i18n/lang/ko/masters/`, HLS in `out/i18n/films/<song>/ko/<rev>/{landscape,portrait}/`.

## 6. Deploy

Cloudflare Pages caps a project at 20,000 files, and one language is about 7,000 (all 19 films, both aspects, three bitrates). Count first:

```
find out/i18n/films -type f | wc -l
npx wrangler pages deploy out/i18n/films --project-name iabied-clean --branch main
```

- A slow network: `python3 tools/mvqa/deploy-staged.py out/i18n/films iabied-clean <log> 32 <song>/ko/<rev> ...`
- Over the cap: archive clean cuts or old revs, or give the language its own Pages project, set in `FILM_I18N_SITE`.

Then in `src/i18n/films.ts`, add the release's printed lines to `FILM_I18N['ko']`, and deploy the site.

A film not listed there falls back to its clean cut with live lyrics, then to English, so a language can roll out film by film.

## 7. When a film changes

A language's picture is a release of the film. Re-run `film-strings` for the film, translate what's new, re-audit, delete the two masters in `out/i18n/lang/<lang>/masters/` and its line in `revs.tsv`, and run `langrelease.sh` again. It takes the next rev.

## 8. The trailer

See `tools/trailer/README.md`: captions and cards take the language, and plates render with `?lang=<id>`.
