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

## 5. Release

Each language has its own Cloudflare Pages project, `iabied-films-<lang lowercased>`, because a language's 19 films nearly fill a project's 20,000-file cap. The whole release runs unattended and is resumable: rerun the same command, and finished steps are skipped.

```
SHA=<the film release's commit> ALL=1 DEPLOY=1 SITE=1 nohup bash tools/i18n/langrelease.sh ko > /dev/null 2>&1 &
tail -f out/i18n/lang/ko/release.log
```

For each film it runs the gate, renders both aspects to `out/i18n/masters/ko/`, checks them, and packages HLS to `out/i18n/sites/ko/<song>/<rev>/`. Then it creates the project if needed, deploys, waits for every master to answer 200, writes the revs to `src/i18n/film-revs.json`, commits, pushes to main and deploys the site. It refuses to deploy above 19,900 files.

- One film at a time: list song ids instead of `ALL=1`, and leave out `DEPLOY=1` and `SITE=1` to stop before anything leaves the Mac.
- `GATE=warn` releases a film that fails the audit. A few English labels can beat the fallback, whose words are all English.
- A film's own render settings: `SPP_and_yet=3` is the default for No. 02. Add others the same way.
- A film that isn't listed in `film-revs.json` falls back to its clean cut with live lyrics, then to English, so a language can roll out film by film.

Test the path on a slice first: `SHA=<sha> RANGE="10 13" NO_AUDIT=1 bash tools/i18n/langrelease.sh ko <song id>`.

## 7. When a film changes

See what's new per language with one command (no browser, under a minute; it exits 1 if anything is missing):

```
npx tsx tools/i18n/film-strings.mts --missing [--lang ko] [<video id> ...]
```

It writes `out/i18n/missing/<lang>/<song>.json`. Add those strings to `public/i18n/films/<lang>/<song>.json`. Words a film added only in code, not in copy.ts, need a scan of that film first: `nice -n 10 npx tsx tools/i18n/film-strings.mts --scan --rescan --base http://127.0.0.1:<port> <video id>`.

Translate what's new and re-audit. Then patch the language's masters with `tools/mvqa/patchrelease.sh` (`LANG_CUT=<lang>`), which re-renders only the changed shots. For a full re-render, delete the film's two masters in `out/i18n/masters/<lang>/` and its line in `out/i18n/lang/<lang>/revs.tsv`, then run `langrelease.sh` again: it takes the next rev.

## 8. The trailer

See `tools/trailer/README.md`: captions and cards take the language, and plates render with `?lang=<id>`.
