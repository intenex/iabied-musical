# Sweep 10 round 10: CJK faces (face-fix)

Branch `mv10-face`. Work list: `out/review/mv10/critic10/glyph-audit.md` (WRONG FACE, UNTRANSLATED, CANNOT TELL rows; No. 01's
flap board and No. 18's stencil are with other builders). Pairs: `out/review/mv10/face/<NN>-<site>/director-pair.jpg`
(main checkout; EN on the left, before, after; one row per language).

Gated head: 45a1c4481

## The two shared changes (the director's narrow exception)

**(a) `src/cinema/kit/i18n.ts` `mapFont`.** A first family the language doesn't name (a film's local alias of a house face)
went to `fams['Inter Tight']` (Noto Sans JP / SC), so the serif aliases lost their serif. Now a name that says serif and
not sans (`/serif/i` and not `/sans/i`) gets `fams.Fraunces` (Noto Serif JP / SC); every other unknown family keeps the
sans. The weight and italic in the string carry over unchanged (italic is dropped in ja/zh as before). Flag:
`?serifmap=0` = before. Faces: `loadFaces` loads Noto Serif JP/SC as a variable face (weights 200-900) for every film in
ja and zh-Hans before setup (`src/i18n/langs.ts` `filmFaces`), so the serif is always loaded before the first frame.
Families that reach the unknown branch in the 19 films: `ICSerif` (Fraunces 300), `ICSerifIt` (300i), `ICSerifBold` (700)
(`heroes/ic-studio.ts` `CF`, used by No. 05, 09, 10) -> serif now; `GHV2Serif`, `GHV2SerifI` (No. 04 v2: loaded, never
drawn) -> serif, no picture; the display, sans and mono aliases (`ICDisplay*`, `ICMono*`, `ICSans*`, `GHV2Display*`,
`GHV2Sans`, `GHV2Mono`, `V2Mono`, `SDPrint*`, `SDStencil`, `SDSign*`, `LDSignPaint*`) -> sans as before.

**(b) `src/cinema/heroes/blocktype.ts` `loadTTF`.** The lent CJK 3D face is now picked by the TTF's family AND weight
(`lentKey`): Fraunces under 500 -> `serif` (Noto Serif 300), else `serifBold` (700); Mono 400+ -> `monoMed` (500), else
`mono` (300); InterTight under 650 -> `sans`; BigShoulders under 800 -> `display700`, else `display` (900). Only the faces
in `font3d` (300 and 700 serif statics exist) are used. Flag: `?lendweight=0` = before. Picture changes: only No. 04's
bridge (Fraunces-300i `paperFont(FONT_URL.serifItalic)`). No. 03's bridge-hole (Fraunces 300/300i) draws English sung
words only; ld-neon's outline face (BigShoulders-700) has no caller (`neonFontsReady` is never called). No. 03's title
(`TITLE_CJK`, BigShoulders-900 -> display, unchanged) md5-equal to main (5619) at 16:9: ja 5.0 `57cc662a`, 9.5 `4610ac71`;
zh-Hans 5.0 `d53d6b38`, 9.5 `f90d4919`; the bridge at 150.0 equal too (ja `e195f27e`, zh `863b7bfa`).

## Film-side

| film | site | time | before | after |
|---|---|---|---|---|
| 04 | bridge minds' placard sub lines, advert bullets and fine print (`bridge.ts` `sub`) | 147.6-165.8 | Noto Serif 700 cut paper | Noto Serif 300 (the English's light register) |
| 04 | vault dial (`gh-vault.ts:243`) CANNOT TELL | ch1/ch2 | digits only (String(i*10)): Martian Mono draws them in every language | unchanged (settled from the code) |
| 05 | packet hero word 甘い / 甜 (`ic-props.ts`) | v2 D-I, pre, ch2 R6, bridge BR-E | Noto Sans 400 | Noto Serif 700 (`PACKET_WORD_BOLD`, `?packetbold=0`) |
| 05 | stork door sub line (`v2-stork.ts`) | 63.1-69.3 | Noto Sans 400 | Noto Serif 400 |
| 09 | board back "see" line (`qz-board.ts:195`) | from 30.5 | Noto Sans | Noto Serif |
| 09 | plaque heads (`qz-plaques.ts:364`) | 53.8-end | Noto Sans 400 | Noto Serif 400 |
| 09 | HUD card sub (`v1-hud.ts:91`) | - | no caller passes `sub`: never drawn | - |
| 09 | CO₂ tag CANNOT TELL (bonus B6) | 116.8-117.2 | ja 空気中のCO₂, zh 空气里的CO₂: ₂ from a system face, thin, dropped onto the sub line (no face in the list has U+2082) | tables: 空気中の二酸化炭素 / 空气里的二氧化碳 |
| 10 | Riemann plate (`intro-plate.ts`, `CF.serif*`; Greek and ˢ fall past Fraunces) | 23.3-31.2 | Noto Sans for ζ σ Σ ξ ˢ | Noto Serif |
| 10 | sheet mark (`outro-sheet.ts:190`) | 233.4-238 | Noto Sans Bold | Noto Serif Bold |
| 10 | banner page "A STORY." UNTRANSLATED (`sh-log.ts`) | 3.1 on; the page rides the paper (seen again at 50 and 230) | English block letters | `copy.ts` `LOG.banner`; ja ある物語。 / zh 一个故事。 as a title page in the banner's lines and strike times (`BANNER_CJK`, `&banner10=0`) |

The banner can't be block letters in a solid script: the page has 7 tape lines, and an 8-dot kanji is a smudge (tried
offline); a 16-line banner would push every later row of the tape and take longer than the gap to the next spoken line.
The title page keeps the English rows' character counts (padded with blanks), so the tear-off and every later tape line
are as before. `sh-log.ts` is a hero only No. 10 uses; the call site had to change there.

Text fit: CJK serif and sans share the full-width advance; the packet word, the placards, the plaques and the sheet mark
fit as before in the pairs (fitText/fitFont measure with the mapped face).

## Gates (45a1c4481)

- `nice -n 10 npx tsc --noEmit -p .`: clean.
- `tools/i18n/check.ts ja zh-Hans --song sixteen-hours`: 64/64 each; `--song could-a-superintelligence-do-that`: 71/71 each.
- `film-strings.mts --missing --lang ja,zh-Hans` over gohard, icecream, quiz, sixteen: 0 missing in both (its rewrite of
  `public/i18n/films/en/sixteen-hours.json` reverted).
- English md5-equal to main (5619), 16:9: No. 04 152.5, 163.0, 164.9; No. 05 57.0, 68.0, 72.5, 79.3; No. 09 31.8, 54.5,
  117.5; No. 10 6.8, 27.0, 237.5, and 9:16 6.8. English is reached by none of the changes: `mapFont` returns at once with
  no language; `text3dFace` is null in English, so `lentKey` decides nothing; `solidScript()` is false; `this.cjk` is
  false; the tables are ja/zh only.

## changed: (ja and zh-Hans; both aspects unless said)

- No. 04 gohard: 147.5-165.9.
- No. 05 icecream: 55.0-94.5, 128.3-154.9.
- No. 09 quiz: 29.0-191.0 (the board's back from 30.5, the plaques from 53.8 to the end; probes at 5, 15, 25, 29 equal).
- No. 10 sixteen: 0-273.6 (the banner page rides the paper and stack, seen in v1 at 50 and in the outro at 230; the plate
  23.3-31.2 and the sheet 233.4-238.0 inside it).
- No. 03 grown, ladder and every other film: none.

## Left

- No. 01 zh `O₂ · 新的废气` (easy-call.json) carries the same subscript: not on this list; worth the same look.
- Mono aliases keep Noto Sans in ja (not M PLUS 1 Code), as the director asked (negligible per the audit).

## Landing review (Opus, 2026-12-13)

HOLD, one site. Ticket: `out/review/mv10/critic10/face-review.md` (main checkout); evidence in `out/review/mv10/critic10/facev/`.
- No. 13 First Try's ransom hook draws one scrap face as `fontString`'s quoted `"serif"` (`heroes/ft-chorus.ts:845` `FACES[5]`). That is a family name, not the generic, and `isSerifAlias('serif')` is now true, so in ja and zh-Hans those scraps (ja 負 一 勝 ！, zh 功 一 成 !) went from Noto Sans 700 to Noto Serif 700, outside every `changed:` range. md5 against `&serifmap=0` differs: ja 39.0, 85.0 and 152.4; zh 39.0.
- To land, either (a) add `&& !/^(ui-)?serif$/i.test(fam)` to `isSerifAlias` and prove No. 13 equal (warm page first), or (b) keep the scraps after a Fable `land` and add No. 13 ja/zh 35.6-56.7, 82.1-97.0 and 144.1-180.0.
- Otherwise proven:
  - English is unchanged in Nos. 01, 03, 04, 05, 09, 10, 12 and 16, both aspects. The only differences were the cold first page and render noise that main also shows.
  - No. 03's title is equal in 9:16 in ja and zh-Hans.
  - The serif faces are loaded before setup, and fresh pages are equal.
  - The 9:16 frames are whole.
  - The gates are green.
- Ranges: No. 10 full (the banner page stays 0-237 mm above the print line all film); 04, 05 and 09 as recorded.
- The table subscript fault is No. 01 `O₂` (ja and zh), for a follow-up.
