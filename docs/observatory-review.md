# Observatory independent review

Review date: 2026-10-21. This review covers the new companion, not the existing musical's media, rendering pipeline, or production availability.

## Findings addressed

- Corrected inferred companion URLs: chapters 7–9 use the authors' grouped `/ii` page; chapter 14 has no appendix and now uses an explicitly labeled resources-index pointer. Verified the actual table of contents and selected topical pages. See `observatory-source-notes.md` for source scope.
- Added serious objections about competing/defensive AIs, possible AI welfare, and the tradeoffs of open weights versus concentrated control. Each distinguishes the skeptical case, the authors' reply, remaining uncertainty, and evidence that could change the assessment.
- Kept claim judgments in the shared notebook so export and reset apply. Saving a judgment no longer incorrectly counts the claim as a completed experiment.
- Separated task capability from deployment scope in the Decision Room's narration. A permission boundary that blocks a change no longer narrates restoration of that rejected change or calls broad deployment a pilot.
- Added accessible claim/objection links into the live guide with relevant claim context. Argument dependencies are explicitly editorial support relations, never independent probabilities or a proof of inevitability.

## Verification

- Isolated companion TypeScript check passed with real content, notebook, guide, and experiment modules.
- Content invariant check passed: 13 unique claims, 23 unique objections, no dependency cycles, valid dependency/objection targets, HTTPS source URLs, and explicit challenges, uncertainties, and evidence tests.
- The Argument Atlas opened in local headless Chrome at 1440 × 1000 with no page errors. The rendered screenshot was inspected for typography, claim-map legibility, source labeling, and integration with the companion navigation. Broader browser checks belong to the root integration report.
- Read the experiment models and every claim/objection. Toy outcomes disclose their fixed rules, invented metrics, idealized safeguards, and selected failure assumptions. Protective controls can succeed; the demonstrations do not calculate extinction risk.
- Read the new server handler, provider chain, and source-context builder. No blocking security finding remained in the reviewed version. Paid calls require explicit enablement, configured models/keys, a private access token, and a manual authenticated request. No live paid-provider call was made in this independent review.

## Final integration follow-up

- Fixed UTF-8 history trimming so long CJK/emoji conversations fit the server byte limit while retaining the newest question. Only role and content are serialized; private metadata is excluded.
- Fixed objection citations to open their actual Skeptic’s Desk record instead of an unrelated claim.
- An independent reread of the guide, configurable provider order, effort selection, incomplete-output handling, and request limits found no remaining P1/P2 runtime finding. Deterministic request-shape checks cover the explicitly supported model IDs.
- A real browser conversation returned a Sonnet 5.5 answer with three working citation links. This is separate from the browser suite’s transport fixtures.
- Blind model reviews exposed attribution and uncertainty weaknesses. The guide instructions now explicitly distinguish editorial objection records from author positions, disallow unmarked invented medical timelines, and keep Socratic turns short and focused. These instructions reduce ambiguity but cannot guarantee model accuracy. Three targeted follow-up outputs still contained source-attribution or policy-calibration weaknesses; live dialogue remains explicitly experimental and private.

## Remaining limits

- The book review and selected source checks are not a systematic research survey. Research abstracts and project pages support limited claims, not the title's overall certainty. The fictional scenarios remain illustrations.
- Prompt instructions and supplied source labels cannot guarantee that a live model's reply is accurate. The guide must continue identifying its provider and distinguishing supplied context from independently verified statements.
- The endpoint's concurrency and hourly-attempt guards are process-local and reset on restart. They are suitable for the documented private manual preview, not a public, distributed billing limit. Public enablement would require a separate review of durable account-wide authentication and spending controls.
- The existing musical checkout contains pre-existing missing canonical files and Dropbox conflict copies. None was repaired as part of this review. Companion checks do not establish that the whole musical builds, deploys, or plays correctly.

## Final expansion review — 2026-10-21

This bounded independent pass read the final `src/site/App.tsx`, `ResearchCompanion.tsx`, `research-companion.css`, `Guide.tsx`, `guide-stream.ts`, research library/dossier/visual/source-peek components and notebook separation. It supplements the root's main integration checks; it does not repeat a broad playback or production test. The main integration preview for the targeted reproduction was the root's clean release copy at port 5193; the companion preview was port 5188.

One P2 integration issue was found and corrected. The existing musical's global media keyboard handlers intercept Space on targets other than text inputs. Consequently the new Sources summary could be clicked or opened with Enter, but pressing Space on the focused summary failed to open it and reached the playback shortcut. This reproduced on both `#/song/easy-call/show` and `#/show`. Root applied a narrow keyboard boundary inside the research companion: stop propagation without preventing the native action, plus Escape to close the main disclosure and return focus to its summary. No Show, Theater or animation implementation was edited for this correction.

The independent targeted retest passed on both routes:

1. Focus the Sources summary and press Space: the drawer opens.
2. Focus the first nested research summary and press Space: the source disclosure opens.
3. Press ArrowRight within that disclosure: no event reaches a window-level media shortcut listener.
4. Press Escape: the main drawer closes and focus returns to Sources.
5. Compare media state before and after: the mounted video's `paused` value stays true. The additional window bubble listener receives zero keydown events for these drawer actions, and neither route emits a page error.

This is local Chromium evidence with the repository's `NO_APP_COPY` guard. It proves keyboard isolation in these tested routes and paused-media states; it is not a new continuous playback, fullscreen, physical-device or production certification. The bounded reproduction and retest recipes are `/tmp/companion-keyboard-review.mjs` and `/tmp/companion-keyboard-fixed.mjs` in this session.

The remaining review found no valid blocking issue. All nineteen authored song-context mappings use existing claim and research IDs; the chapter pointer handles the grouped Part II notes and chapter-14 resources pointer. The new nav links and source drawer do not call a player-control method or change the musical's route when merely opening a disclosure. Research cards/dossiers distinguish methods, limitations, source depth and qualitative diagrams from measurements. The guide's success-only `completedHistory` reference excludes canceled/failed attempts from later outgoing conversation history; partial answers remain labeled incomplete. Its request preparation serializes role/content only, and private notebook state is neither imported by the guide nor included in the source context.

Earlier in this expansion, an independent pure-function review found named-paper retrieval being outranked by common words and generic claim overlap. Root fixed title/ID weighting, rare-word matching, acronym aliases and latest-question preference. Reprobes for BrowseComp, SAD, CoT-Control, shutdown resistance and alignment faking passed. Five additional probes with a distracting earlier exchange retrieved the expected inoculation, sleeper-probe, monitoring/sandbagging, controllability and shutdown records. All 169 claim-pair packet-bound probes passed after the fix; the largest complete system string was 14,992 characters, with the separately enforced source-packet bound retained. These are deterministic retrieval checks, not judgments of generated answer accuracy. No paid-provider call was made in this final review.

### Continuous-show context follow-up

The final source drawer snapshots the current continuous-show hash when opened, including `book-NN` scenes mapped to the corresponding song, and explicitly holds that reading context while the show advances. A narrow independent test found that React's nested disclosure toggle reached the outer `onToggle` handler: after opening at `#/show/book-03` and silently advancing the URL to `#/show/ice-cream`, opening a nested research source changed the supposedly held card. Root restricted snapshotting to `event.target === event.currentTarget`, preserving the outer-opening behavior while ignoring nested toggles.

The targeted independent retest on port 5193 passed: `book-03` opened Grown, Not Crafted / chapter 2; a silent `history.replaceState` to Ice Cream followed by a nested source toggle kept Grown, Not Crafted / chapter 2; closing and reopening the main drawer then correctly selected Ice Cream / chapter 4. No page errors occurred. The session recipes are `/tmp/companion-context-nested.mjs` (reproduction) and `/tmp/companion-context-held-fixed.mjs` (guarded retest). No Show or animation code was edited for this follow-up, and no further blocking finding remains in this bounded source-context review.
