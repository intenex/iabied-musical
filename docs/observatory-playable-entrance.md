# An experiment at the front door

21 October 2026. The main landing page now opens with the same star-and-circle experiment as the Observatory. Its drawing is a working model of three inspectable rules. Swapping places or colors prepares a test; Run reveals the computed choices. Predictions are optional and compare only the guesses actually made. The experiment neither stores activity nor awards progress.

The instrument is shared in `SameAnswerExperiment.tsx` with independent scoped styles, so the main and Observatory entrances use identical rules and behavior. A parameterized destination links directly from the first result to the trained-network generalization chapter. Reset clears the temporary trials, comparisons, guesses and rules. The three musical, experiment and learning entrances remain direct links in a secondary strip. Songs, cinema, background animation and show playback are untouched.

On phones the first swap brings the complete instrument into view. Run sits beside the controls; the optional prediction disclosure cannot push it below the changed input. The resulting objects, wires, choices and concise explanation remain together. The diagram is descriptive, and its decorative halo cannot intercept pointer events on the adjacent controls.

## Independent review

The review compared actual desktop and phone operation with the interaction principles illustrated in [Nicky Case’s Neurotic Neurons design account](https://blog.ncase.me/neurotic-neurons-design-patterns/): a visible manipulation, a meaningful response and a next experiment. The critic identified the old directory-only opening, distant phone Run button, missing direct continuation, small desktop diagram labels and excessive separation between the first tap and its changed input. These were corrected. A final unforced-pointer review passed predictions, observations and actual continuation at 320, 390, 768 and 1440 pixels on both entrances. A final directional-copy correction removes the obsolete word “below.”

Local reproducible checks:

- `home-experience-browser-test.ts`: 177 assertions across four widths, including all four rule configurations, optional predictions, retained comparison, reset, keyboard navigation and the rest of the Observatory home.
- `main-entrance-browser-test.ts`: 16 grouped checks across four widths, including initial phone action visibility, the complete scene after first interaction, prediction-free and predicted runs, exact outcomes, reset, direct generalization continuation and keyboard entry to the other paths.

Evidence is in ignored `out/observatory-qa/main-first-play/`, `out/observatory-qa/home-experience/` and `out/entrance-critic-20261021-v2/`. Tests use isolated browser data and stubbed API status responses. No paid calls, new jobs, provider changes or cost-guard changes. These checks establish local behavior, not novice learning outcomes or public deployment.

The isolated release checkout built the complete site successfully. Its production preview repeated all 177 home assertions and 16 grouped main-entry checks successfully. This remains local release evidence.
