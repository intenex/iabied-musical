# Musical entrance, living illustrations, and incident library

## Edit map

- Main entrance: `src/site/MainLanding.tsx` and `main-landing.css`. The primary action opens `#/show`. The small experiment is optional below the musical introduction.
- Companion entrance: `src/observatory/ObservatoryHome.tsx` and `observatory-home.css`. The primary action opens `/#/show`. Existing activities remain available below it; the workshop preview and full directory use disclosures.
- Meaningful hero illustration: `LuminousField.tsx` and `luminous-field.css`. A city, people, an AI tower and routing paths illustrate the question of human control. The comparison is an authored illustration, not a safety intervention or a claim that human review solves alignment.
- Five animated learning paths: `HomeRouteIllustration.tsx` and `home-route-illustration.css`. `home-motion.ts` gates ongoing CSS motion on visibility, page visibility, reduced-motion preference and the visitor's pause control.
- Optical star/circle: `specimen-optics.tsx`, `specimen-instrument.tsx` and CSS. The actual objects and lighting continue moving gently while visible, at a 30 fps ceiling and up to 2x pixel density. Control changes still work while paused. Canvas unavailability exposes the vector fallback; both paths respect motion preferences.
- Research incidents: `research/incidents.ts`; schema in `research/types.ts`; authored reading and premise connections in `research/incidents-bridges.ts`.
- Incident explanation: `IncidentReplay.tsx`, `IncidentScene.tsx` and their CSS. Nine authored scenes show the relevant actors, permissions, data and consequences as visitors choose steps or play a finite sequence. Phones retain context labels while expanding the current causal object beside its controls. An optional access-boundary explanation adds detail. The schematic has no physical/network scale and is not an exploit simulator. Original reports, initial permissions, observed impact, response and evidence limits are exposed separately.
- Research entrance/filtering: `ResearchRoom.tsx`. Six real incidents, two authorized demonstrations, and one bounded field evaluation supplement the existing research. The Hugging Face production intrusion and OpenAI research-cluster compromise have separate records. The latter's independent-review limitation is explicit.
- Research continuity: returning from a dossier restores the exact featured card, reading-trail link, comparison link or filtered collection card that opened it. Reading trails reopen before focus returns. Claim and objection deep links in `ArgumentAtlas.tsx` reveal the selected explanation rather than leaving it below a general introduction.
- Research diagrams: `ResearchVisual.tsx`. Existing mechanisms now have a pausable explanation sequence; manual state selection stops automatic advancement. Offscreen and hidden-page state suspend it. Reduced motion keeps direct step controls.
- Room asset recovery: `room-recovery.ts`, installed in `main.tsx`. A Vite lazy-asset failure may refresh the current URL once per loaded build in this tab, guarded by session storage with no timeout expiry. Ordinary rendering exceptions do not trigger reload. Offline or unavailable storage leaves the explicit room retry available. Saved notes are not deleted.

## Evidence boundaries

The reported Learn AI failure did not recur when the current user tab was inspected. A missing production lazy chunk was reproduced by controlled 404 injection: the new recovery opened Learn AI, retained the URL and saved-note sentinel, and limited a persistent error to one reload. This verifies recovery for stale/missing assets; it does not establish the original screenshot's exact cause.

Research records classify what happened, not only where the agent began. An evaluation-origin escape can still cause a real incident. Authorized demonstrations and the supervised shop trial are separately labeled. Attribution and motivations remain qualified where primary reports disagree or evidence is incomplete. The collection is curated, not an exhaustive census of every AI incident.

The research-cluster illustration separates host escalation from the later run that reused cached key material. The Claude illustration separates the package incident from reactions in other runs. Dashed separators do not imply a causal link. EchoLeak illustrates retrieval, generated content and outbound rendering/network behavior, not a leak caused by email arrival alone. Repeated records, workers and objects illustrate their kind, not a measured quantity.

## Manual local checks

Use isolated Chromium and the repository's `NO_APP_COPY` launch guard. No provider requests or real user profiles are required.

- `tools/observatory/room-recovery-browser-test.ts`: production lazy-file failure, one recovery, bounded persistent failure, URL and saved-note preservation.
- `tools/observatory/incident-browser-test.ts`: every incident timeline step, classification filtering, factual summaries, original-source links and narrow-screen layout, plus Play/Pause behavior.
- `tools/observatory/incident-scenes-browser-test.ts`: all nine mechanisms and every step at 1440/390/320 pixels, current-object/control proximity, boundary explanations, unchanged source links, layout and playback suspension. Supports `OBSERVATORY_QA_URL` and `INCIDENT_SCENES_QA_OUT`; requires a local server and blocks provider/network writes.
- `tools/observatory/continuity-browser-test.ts`: 44 groups at four widths, including exact-origin returns, direct claim/objection focus, trails, keyboard navigation and preservation of private local state. Supports `CONTINUITY_QA_OUT`.
- `tools/observatory/specimen-optics-browser-test.ts`: lasting motion, pixel density, exact WebGL draw suspension, controls, fallback/cleanup observations.
- `tools/observatory/home-experience-browser-test.ts`: the musical CTA, actual three-rule experiment, predictions, keyboard controls, route discovery and optional workshop preview.
- `tools/observatory/main-entrance-browser-test.ts`: musical-first action, optional experiment, preserved header keyboard behavior, direct companion routes.
- `tools/observatory/navigation-evidence-browser-test.ts`: learned navigation and the source filing desk, including prediction concealment and retry focus.
- `tools/observatory/experience-gauntlet-browser-test.ts`: representative cross-room regressions.

All are manual local scripts. No new scheduled, hosted, paid, or CI jobs are enabled.
