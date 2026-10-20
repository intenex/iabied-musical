# The Observatory

The musical supplies the emotional experience. The Observatory lets a visitor test a mechanism, identify a disputed premise, encounter the strongest objection, and decide what evidence would change their view. It lives at `/explore/` and has its own entry point and stylesheet, so it does not modify the songs, cinematic systems, audio, or show playback.

## The experience

The entrance is an interactive astronomical instrument with three lenses: capability, objectives, and control. Visitors can start as a newcomer, a skeptic, someone who wants the reasoning, or someone who needs space. No profile is inferred and no agreement score is kept.

1. **The Wish Machine.** Make a prediction, specify a greenhouse objective, change optimization pressure and guardrails, and inspect the resulting garden. Seven fixed plans make the difference between a measured goal and wider wellbeing visible. Every rule and invented score is inspectable. Both successful and undesirable outcomes are possible.
2. **The Decision Room.** Set a system’s capability, choose deployment controls, and select the assumed world. Trace where a failure could be caught, how its reach could be limited, and what might be reversible. The visitor chooses the hidden failure assumption; the experience does not smuggle in inevitable catastrophe.
3. **The Argument Atlas.** Thirteen linked claims with premises, source locators, the strongest challenges, and evidence that would change the argument. The hinge finder helps locate the precise point of disagreement. Visitors can mark each claim persuasive, uncertain, unconvincing, or unexamined.
4. **The Skeptic’s Desk.** Twenty-three searchable objections covering capability, alignment, control, and governance, including benefits, policy costs, defensive AI, AI welfare, and open-model tradeoffs. Each offers the skeptical case, the book’s reply, what remains unresolved, and a test that could change the picture.
5. **The Dialogue Room.** A source-grounded guide with three modes: explain clearly, make the strongest objection, or find the hinge through questions. Claude is preferred among configured providers, followed by GPT-6 Luna and MiniMax M3.1 Flash only on explicit credit/quota exhaustion. Sonnet uses medium effort; the fallbacks use low effort after a bounded comparison. Context comes from bounded authored records, not the full book or private notes. Responses link to their supplied claim and objection records.
6. **Field notes and the Reading Room.** Browser-local reflections and claim positions can be exported or erased. A blocked-storage browser keeps notes in memory with an explicit warning. The method explains the differences between findings, arguments, analogies, fictional scenarios, and toy models.

The visual language uses the existing locally hosted fonts with dark instrument panels, cream type, brass accents, and teal diagrams. Interaction changes the argument or experiment state; no continuous motion or new cinematic engine is required. Mobile, keyboard, and reduced-motion use are first-class.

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

The private guide’s configuration and bounds are in [observatory-ai.md](observatory-ai.md). Its production switch is off unless explicitly configured. Browser verification intercepts the guide transport with clearly identified fixtures; it never spends API credits. Source coverage is documented in [observatory-source-notes.md](observatory-source-notes.md), browser evidence in [observatory-ui-verification.md](observatory-ui-verification.md), and independent review in [observatory-review.md](observatory-review.md).

## Verification on 2026-10-21

- Companion TypeScript and independent static build passed.
- All 40 model, data-integrity, Unicode-history, source-navigation, and backend tests passed. Model coverage includes 72 garden configurations and 144 deployment configurations. Backend tests use mock provider responses and real loopback HTTP.
- Eight browser acceptance groups passed across eight routes at desktop, 390px, and 320px, including export/reset, keyboard navigation, mobile results, source links, and exclusion of field notes from API requests. These are local browser checks, not a full assistive-technology audit.
- A real browser conversation returned a Sonnet 5.5 answer with three source links. Separately, 39 live comparison requests and blind answer reviews selected Luna ahead of Flash; three post-review prompt checks completed. See [model comparison](observatory-model-comparison.md) for exact samples, timing, quality findings, and limitations. An earlier MiniMax-M3 connectivity check also succeeded.
- A clean isolated checkout of current remote main passed the full repository TypeScript check and full prebuilt-site packaging; the musical’s Explore link opened the companion in the browser. The shared working directory has pre-existing missing canonical musical files and Dropbox conflict copies, so a full check there fails for those existing files. No such files were repaired or changed.
- No production deployment, plan change, paid overage, background AI work, or new recurring job was enabled.

For the configured private preview, run with `--mode observatory --port 5188`. Its local credentials and invitation code remain in ignored files. Restart the server after changing environment settings so previously loaded process values cannot mask the new settings.

## Safe editing boundaries

New client code is entirely in `src/observatory/` and `explore/`. New server code is entirely in `server/observatory/`. Existing changes are limited to one Explore link in `src/site/App.tsx`, the new build entry and dev middleware in `vite.config.ts`, and packaging the optional private guide in `scripts/build-vercel.sh`.

The book text stays outside committed source. Every shipped explanation is an original paraphrase. The source notes state the actual reading coverage and limits; there is no claim to have addressed every possible objection or established a scientific consensus.

## Further creative directions

The strongest extensions build on this same loop of prediction, intervention, inspection, and disagreement:

- **The Training Mirror:** construct two rules that fit identical examples, then choose the test that separates them. Visitors experience underdetermination themselves.
- **The Treaty Table:** a transparent coordination game with controllable incentives and verification. Both cooperation and defection can succeed under different assumptions; governance is a real design problem, not a slogan.
- **The Court of Possible Futures:** the visitor supplies a position; an AI advocate and critic produce source-linked briefs, then the visitor identifies which evidence matters. Keep roles and model limitations visible, with no synthetic consensus or jury score.
- **The Letter From Tomorrow:** an explicitly fictional, visitor-authored account of a future worth protecting, connected to ordinary present life. No invented personal predictions or emotional pressure.

These are future designs, not shipped features. User observations should decide which earns the next development cycle: whether a newcomer can explain the mechanism, whether a skeptic feels accurately represented, and whether visitors voluntarily keep exploring.
