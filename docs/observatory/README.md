# The Observatory

The musical supplies the emotional experience. The Observatory lets a visitor test a mechanism, identify a disputed premise, encounter the strongest objection, and decide what evidence would change their view. It lives at `/explore/` and has its own entry point and stylesheet, so it does not modify the songs, cinematic systems, audio, or show playback.

## The experience

The entrance puts the musical first. An optional animated city-planning example lets visitors change a request, inspect the two-site choice, and follow its consequences. The companion then offers small experiments and question-led routes into learning, evidence and objections. No profile is inferred and no agreement score is kept.

1. **The Wish Machine.** Make a prediction, specify a greenhouse objective, change optimization pressure and guardrails, and inspect the resulting garden. Seven fixed plans make the difference between a measured goal and wider wellbeing visible. Every rule and invented score is inspectable. Both successful and undesirable outcomes are possible.
2. **The Decision Room.** Set a system’s capability, choose deployment controls, and select the assumed world. Trace where a failure could be caught, how its reach could be limited, and what might be reversible. The visitor chooses the hidden failure assumption; the experience does not smuggle in inevitable catastrophe.
3. **The Argument Atlas.** Thirteen linked claims with premises, source locators, the strongest challenges, and evidence that would change the argument. The hinge finder helps locate the precise point of disagreement. Visitors can mark each claim persuasive, uncertain, unconvincing, or unexamined.
4. **The Skeptic’s Desk.** Twenty-three searchable objections covering capability, alignment, control, and governance, including benefits, policy costs, defensive AI, AI welfare, and open-model tradeoffs. Each offers the skeptical case, the book’s reply, what remains unresolved, and a test that could change the picture.
5. **The Dialogue Room.** A source-grounded guide with three modes: explain clearly, make the strongest objection, or find the hinge through questions. Claude is preferred among configured providers, followed by GPT-6 Luna and MiniMax M3.1 Flash only on explicit credit/quota exhaustion. Sonnet uses medium effort; the fallbacks use low effort after a bounded comparison. Context comes from bounded authored records, not the full book or private notes. Responses stream as real provider text arrives, with headings, lists, short paragraphs and inline links to supplied claims, objections and research. Stopped or incomplete answers are visibly labeled and excluded from subsequent conversation context.
6. **The Training Mirror.** Four rules agree on the same training examples. Visitors choose held-out tests, inspect each rule’s predictions, and discover which distinctions their evidence supports.
7. **The Treaty Table.** A six-round coordination game with inspectable payoffs, verification costs, enforcement assumptions and three published neighbor strategies. Changing settings affects future rounds while the record preserves earlier terms.
8. **The Court of Possible Futures.** Nine sourced premises can be assembled into the strongest case, the strongest challenge, and evidence that would change the visitor’s mind. Visitors write their own brief; no synthetic jury score or forced conclusion is generated.
9. **A Letter from Tomorrow.** An explicitly fictional future changes with oversight, benefit distribution and cooperation assumptions. The visitor writes a private letter and explicitly chooses whether to export it or append a copy to field notes.
10. **The Evidence Observatory.** A curated collection of primary-source studies and documented incidents, with interactive mechanisms, methods, findings, limits and original-source links. Search, intersecting filters, two-study comparison, reading journeys, evidence connections and stable study deep links make the material explorable. The reading depth and source-check date are visible. This is a curated collection, not an exhaustive review.
11. **Field notes and the Reading Room.** Browser-local reflections and claim positions can be exported or erased. A blocked-storage browser keeps notes in memory with an explicit warning. The method explains the differences between findings, arguments, analogies, fictional scenarios, and toy models.

The visual language uses locally hosted fonts, dark instrument panels, warm highlights and precise diagrams. Finite animations follow actual changes in the authored experiments; pause controls and manual steps support inspection. Optional depth keeps the opening approachable. Mobile, keyboard and reduced-motion use are design requirements; per-wave receipts distinguish runtime checks from source-only checks.

## Run and verify

Use the repository’s supported Node runtime. No dependencies were added.

```sh
npx vite --config vite.observatory.config.ts
# Open http://127.0.0.1:5186/explore/

npx tsc -p tsconfig.observatory.json --noEmit
npx tsx --test src/observatory/*.test.ts server/observatory/*.test.ts
npx tsx tools/observatory/browser-check.ts
npx vite build --config vite.observatory.config.ts
```

The standalone build goes to ignored `out/observatory/` and includes only the companion and its four fonts. The regular Vite build includes `/explore/` beside the musical and studio. `scripts/build-vercel.sh` packages the separate guide function; it does not enable it or change deployment triggers. Never deploy the companion-only build over the complete musical.

The private guide’s configuration and bounds are in [observatory-ai.md](ai.md). Its production switch is off unless explicitly configured. Browser verification intercepts the guide transport with clearly identified fixtures; it never spends API credits. Source coverage is documented in [observatory-source-notes.md](source-notes.md).

## Safe editing boundaries

Companion code lives in `src/observatory/`, `explore/` and `server/observatory/`. Two new files in `src/site/` implement the musical’s source drawer. Narrow integration changes in `src/site/App.tsx` add research navigation, a horizontally scrollable navigation group on small screens, and the source drawer. The drawer follows song context across all 19 catalog songs and stays in the header, clear of playback controls. During the continuous show it captures the current song or lead-in scene when opened, then preserves that reading context while the visitor inspects it. `vite.config.ts` mounts the separate entry/API; `scripts/build-vercel.sh` packages the streaming guide. No songs, audio, scores, cinematic systems or animation files were edited.

The book text stays outside committed source. Every shipped explanation is an original paraphrase. The source notes state the actual reading coverage and limits; there is no claim to have addressed every possible objection or established a scientific consensus.

## Notes in this folder

One note per exhibit: what it teaches, how its model works, and the sources checked. Files ending in `-evidence` record a source check for one research dossier. They describe the exhibit as built; the code in `src/observatory/` wins where they differ.
