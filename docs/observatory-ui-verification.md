# Observatory UI verification

Verified locally on 2026-10-21 (Asia/Tokyo), using Playwright’s separate Chrome for Testing against the standalone Vite entry at `http://localhost:5186/explore/`.

## Reproduce

With the local Vite server running:

```sh
node_modules/.bin/tsx tools/observatory/browser-check.ts
node_modules/.bin/tsx --test src/observatory/experiment-model.test.ts
```

`OBSERVATORY_QA_URL` can select another local entry URL. The browser script uses the `chromium` channel, never the user’s Chrome application, and imports the existing `NO_APP_COPY` flag so launching the test does not copy the Chrome application bundle. Browser contexts are isolated from the user's existing notes and sessions, and close after the run.

## Results

The browser suite passed eight grouped acceptance flows, with no uncaught browser errors:

- Wish Machine: a prediction is required; pressure changes the plan menu; authenticity, habitat, and accessible-path guards each change actual selected outcomes; reset clears predictions and guards; the complete plan menu opens for inspection.
- Decision Room: experiment tabs update the route; staging, evaluation, independent approval, and verified restore produce distinct conditional traces; a clean assumed world can succeed; advanced capability is not treated as a harmful goal; reset restores initial controls.
- Argument Atlas: a direct claim link selects the intended claim; a judgment can be chosen with the keyboard; the judgment survives reload and appears in the notebook.
- Notebook: reflection text survives reload; an actual browser download contains both the reflection and selected claim; erase cancellation preserves notes; confirmed erase clears Observatory state while leaving an unrelated local-storage key intact.
- Skeptic's Desk: subject filtering changes the visible set; a search with no matches gives a recovery action; recovery restores all questions; an objection deep link opens the intended answer; its relevant-claim action navigates to the Atlas.
- Dialogue Room, with explicitly stubbed transport: a disabled status disables sending; a missing access code prevents a POST; a fixture answer names its fixture provider and fallback status; source context is expandable; notebook text is absent from the outgoing payload; an error retains the user's question.
- Layout: all eight routes fit the document width at 1440, 390, and 320 pixels. Wish and deployment result states also fit the checked mobile widths.
- Accessibility basics: fresh-document Tab reaches the skip link; Enter moves focus to main; Space activates a judgment; reduced-motion preference is enabled for the entire suite. This is not a full assistive-technology audit.

The separate model suite passes seven tests, including all 72 objective/pressure/guard combinations and all 144 capability/scenario/control combinations. The experiments and model also pass a scoped strict TypeScript check. The browser script imports the existing render helper, whose global window declarations belong to the wider studio project; a standalone check of that script without those declarations is not the same as the scoped experiment check.

## Evidence and limits

Screenshots and the machine-readable acceptance result are generated under ignored `out/observatory-qa/`:

- `home-1440.png` and `home-390.png`
- `wish-desktop.png` and `wish-phone.png`
- `deployment-desktop.png` and `deployment-320.png`
- `results.json`

The home and experiment captures were visually inspected for legibility, layout, and control/result correspondence. Screenshots start at scroll position zero to avoid Chrome's full-page capture artifact for an offscreen fixed skip link.

Every `/api/observatory` request in the browser acceptance suite is intercepted with an explicit UI test fixture. Fixture answers identify themselves as fixtures. No real model was called, no credits were spent, and this suite establishes neither live-provider availability nor provider fallback behavior. Backend tests and real deployment evidence must be reported separately.

The Wish Machine is an original fixed-plan optimization analogy, not a learned model. Counts and wellbeing scores are invented teaching units. The Decision Room is a conditional scenario tree, not a risk forecast. Its controls have distinct effects under stated assumptions; the UI also explains that those assumptions can fail in reality. The independent review's two wording findings were corrected: task capability no longer silently fixes site scope, and a blocked action no longer claims to have changed state that must be rolled back.

No song, score, animation, cinema, or existing show files were changed for these experiences or this verification work. No CI, deployment, recurring job, or paid integration was added by this work.
