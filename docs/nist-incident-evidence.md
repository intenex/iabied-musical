# NIST profile incident rail — Wave 123

## Source and scope

Primary source: NIST, *Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile*, NIST AI 600-1, July 2024, <https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf>. Source sections, suggested-action tables, and Appendix A were read directly on 2026-10-27 before implementing the model. The source mapping was independently checked by the science reviewer.

Page convention: **printed page** means the number printed in the document; **viewer page** is the one-based PDF position. Four opening pages precede printed page 1. Thus printed p. 31 is viewer page 35 (`#page=35`). The model stores the zero-based PDF index (`pdfPage = printed page + 3`) and converts it to a one-based viewer link.

Section 1 (printed pp. 1–2) identifies the profile as a voluntary, cross-sectoral companion to the AI RMF. Section 3 (printed pp. 12–13) says applicability varies by risk, system, lifecycle stage, and actors, and explains the GV/MP/MS/MG action prefixes. The exercise does not claim every action applies everywhere or that its desks form the AI RMF's required order.

## Exact action mapping

All descriptions below are paraphrases. Local mechanics are deliberately authored adaptations, not NIST prescriptions or implementation-completeness claims.

| Local action or evidence | Verified 2024 action | Printed page / viewer page | What the source supports; local adaptation |
|---|---|---|---|
| Assign the visitor-services owner | GV-2.1-001 | 17 / 21 | Roles, policies, and communication procedures for GAI incidents and performance. Fictional owner Mara can investigate, pause directions, and ask for corrections. |
| Keep a report ticket and its changes | MG-4.3-002 | 45 / 49 | Procedures to record and track reported errors, near misses, and negative impacts. Both fictional cases begin as recorded error reports; the final ticket remains open to new evidence. |
| Inspect the answer's source record against today's notice | MS-2.5-003 | 31 / 35 | Review and verify output sources and citations in measurement and ongoing monitoring. A source's existence does not prove that it is current or correct. |
| Identify content origin/history | MP-2.1-001 | 24 / 28 | Document assumptions and practices for origin and lineage. Here the source record distinguishes a real stale booklet from a nonexistent cited notice. |
| Prepare candidate retrieval/template corrections | MS-2.5-005 | 31 / 35 | Verify training/TEVV data provenance and grounded fine-tuning or retrieval data. The lab adapts the grounding idea to two fixed museum content paths; it does not train or modify an AI model. |
| Test the original and optionally a second wording | MS-2.5-001 | 31 / 35 | Avoid generalization from narrow, non-systematic, anecdotal assessments. Two authored tests demonstrate a missed path, not reliability or a real deployment evaluation. |
| Pause gallery directions; show the desk notice | GV-1.7-001 | 17 / 21 | Protocols to deactivate GAI systems when necessary. Here an assumed enforceable, narrower subsystem fallback substitutes a desk notice. This is a local containment analogy, not a full decommissioning plan. |
| Escalate a failed wording back to source review | MG-4.1-007 | 45 / 49 | Monitoring actors' ability to evaluate reported issues and promptly escalate them. The local return route permits a second investigation and candidate. |

## Appendix A grounding and limitations

- A.1.2, printed pp. 47–48: governance can involve additional human review, tracking, documentation, management oversight, and context-specific use restrictions.
- A.1.4, printed pp. 48–49: iterative TEVV, with explicit limits of restricted benchmarks and lab conditions. The UI's two fixed examples are explicitly not a deployment evaluation.
- A.1.6, printed pp. 51–52: provenance concerns content origin and history and can support accountability alongside other mechanisms. The booklet's provenance is genuine but its information is obsolete; today's separate signed notice provides the factual comparison. The nonexistent citation has no matching notice-register entry.
- A.1.7, printed p. 52: feedback before and after deployment can inform monitoring and reveal performance changes.
- A.1.8, printed pp. 52–53: incident definition is based on specified kinds of harm; actor roles, logs, version history, and metadata help response and information sharing. This benign closed-gallery error is expressly a **response teaching analogy**, not asserted to satisfy that harm-based incident definition, a legal reportability assessment, or a compliance recommendation.

## Deterministic fictional mechanics

Two cases share a report rail but have different diagnoses, test prompts, content paths, and repairs:

1. **Yesterday's map:** a real but superseded visitor booklet, revision 4. Candidate 1 refreshes the main directions index. An alternate afternoon question still uses the stale afternoon index. Candidate 2 refreshes that index too.
2. **A source that isn't there:** the answer cites nonexistent Notice 9. Candidate 1 adds a notice-register check for direct questions. A group-visit template still bypasses the check. Candidate 2 applies the check there too.

Five independent switches change the actual authored route:

- No owner parks the ticket before fallback, diagnosis, or repair, regardless of the other switches.
- No source trail ends diagnosis without a candidate. A configured fallback can still contain new directions first.
- One-wording testing misses the alternate path. Under the explicitly fictional release policy, candidate 1 becomes live if no hold exists; an existing hold remains because this narrow evidence does not remove it. This policy is intentionally inspectable and is not endorsed.
- Two-wording testing finds a fixed alternate failure. Without a return route, the failure is recorded and candidate 1 stays unreleased.
- A return route sends the failed wording through source → candidate 2 → both tests → reassessment. Candidate 2 becomes live under the local policy, the visitor desk is informed, and other languages/templates/visitors/source changes remain untested.

Containment affects what new questions receive while review proceeds. It does not erase earlier answers, establish a cause, or improve a test result. With no owner, the configured fallback cannot be activated. No quantitative risk reduction, probability, confidence score, response duration, certification, or complete safeguard recipe is calculated.

## Interface and motion

The report token moves along the exact event sequence, including the repeat visits. The museum rail is an illustrative visual metaphor. Full event evidence is available in an optional current-desk disclosure, while the concise current result, exposure, test state, and action controls remain together.

The route lasts at most 11 authored events. Animation occurs only through user-requested finite playback. Pause preserves progress; resume continues. Hidden documents and offscreen stages pause playback; a user resumes explicitly. Reduced-motion preference or the local motion-off control prevents animated playback while manual stepping remains available. The animation's timing is not an incident-response measurement. SVG geometry and HTML station labels share normalized coordinates via `preserveAspectRatio="none"`, including narrow fixed-height layouts.

All state is temporary component state. No storage, saved learner checkpoints, server requests, AI calls, providers, dependencies, jobs, media players, or hosted schedules were added or changed.

## Verification and handoff

Builder verification: pinned Node 22.23.0 ran `--experimental-strip-types --test src/observatory/nist-incident-model.test.ts`: **7 tests pass**, including all 64 combinations of cases/settings, dependency gates, source-case differences, a real return loop, containment/exposure separation, page links, boundary language, and bounded frame input validation. An independent narrative review caught and corrected a first-test wording mismatch in the invented-source case. A regression now checks both test modes and both candidate revisions: the stale-map repair yields the closure notice, while the absent-register-entry repair yields the desk notice. No Git command, build, or typecheck was run in the Dropbox checkout.

The root task owns isolated build, TypeScript checks, integration, browser rendering, keyboard/phone checks, and final Git operations. Builder test success does not claim those checks have passed.

Builder storage audit: no downloads, dependencies, caches, build output, generated test directories, or temporary scripts were created. The only output is the five authorized source/test/evidence files. Existing project assets and ongoing work were preserved; no deletion was warranted.
