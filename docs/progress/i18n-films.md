# On-screen words in other languages (branch i18n-films)

The user's note (2026-11-06): "Translations for Japanese and Chinese should translate all the text in the music videos from English to Japanese and Chinese, not just the spoken words... get ready to do this in an extensible way so we can easily add other languages as well without sacrificing quality anywhere". And: playback must be flawless everywhere (AirPlay, HDMI, poor hardware).

## RESUME HERE
See the state in the sections below; the exact next steps are at the end of **State**.

**Gated head:** none yet

## How it works
One fully rendered film per language, from one render switch: `?lang=<id>` on the studio page. Code: `src/cinema/kit/i18n.ts`; adding a language: `docs/i18n-add-a-language.md`.

- **copy.ts:** the Vite plugin `tools/i18n/vite-film-copy.ts` adds `X = __localize(X, 'folder/X')` to each export at serve time, without editing the files. Lookups there match exactly, so code ids stay safe.
- **Draw time:** `fillText`, `strokeText`, `measureText`, `text3d` and `setText` swap what's in the table, case aside. Anything still holding Latin letters goes to `window.__i18nLeft`.
- **Faces:** the `font` setter appends the language's faces, italics go upright, and letter spacing is scaled where it's set. 3D text takes a static face. Fonts are in `public/.cache/i18n-fonts/` (`tools/i18n/fonts.py`).
- **Lyrics:** `song.ts` gives `drawLyrics` a clock with the language's lines. The sections' clock stays English, so hits still land.
- **Release:** the release servers are dev servers (`releasesome.sh`, `clean.sh`), so the plugin runs. It also applies in a build, as a no-op in English.
- **Tools:** `film-strings.mts` (the English lists), `film-audit.mts` (the gate), `langrelease.sh` (render, check, HLS), `english-same.sh` (English frames unchanged).
- **Site:** `FILM_I18N` in `src/i18n/films.ts`. `Player.tsx` plays a language's own film with nothing over it, then falls back to the clean cut with live lyrics, then English.
