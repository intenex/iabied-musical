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
