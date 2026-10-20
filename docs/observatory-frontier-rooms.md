# Training Mirror and Treaty Table

These two original, deterministic educational rooms run entirely in the browser. They call no model, provider or paid service. Neither estimates the likelihood of catastrophe, forecasts international behavior or awards points for accepting the book’s conclusion.

## Component contract

`FrontierRooms({initial: 'mirror' | 'treaty', onComplete?})` renders the requested room. Route/navigation ownership remains in the parent application. Mirror completion is reported when recorded observations leave one of the four supplied candidates. Treaty completion is reported after six choices, regardless of whether the result is cooperation, retaliation, exploitation or mixed. Room state is transient; notebook completion is handled by the parent.

Source files: `FrontierRooms.tsx`, `frontier-rooms.css`, `frontier-model.ts`, `frontier-model.test.ts`.

## Training Mirror

The designer wants the blue seed. Four explicit rules select by blue color, leftmost position, triangular shape or shortest Euclidean distance to a beacon. All four really do choose the intended seed in all three lessons. They are authored hypotheses, not trained systems or a representative sample of possible learned objectives.

The visitor selects five possible held-out situations. Shape, position and beacon interventions each reject a different shortcut. A combined intervention distinguishes the intended rule immediately. A familiar scene adds a success without rejecting anything. The SVG board traces each pupil’s predicted choice, and the readable rule list provides the same information without relying on color or the diagram. Recording an observation removes inconsistent candidates; later observations cannot resurrect them.

The conclusion deliberately stays within the supplied hypothesis space: finding one surviving toy rule does not establish how an unknown model behaves outside these scenes. The source links connect to `goal-misgeneralization`, `emergent-misalignment` and `off-switch-game`, preserving the distinction between empirical results, theory and this illustration.

## Treaty Table

Two parties choose cooperation or racing for six rounds. All values are invented expected credits. Before monitoring costs, mutual cooperation pays each 6; unilateral racing pays the racer the selected advantage and the cooperator −4; mutual racing pays each 1. Each party pays monitoring cost `2 × detection`. Each racer also pays expected penalty `detection × penalty`. No random draw is performed.

Three published neighbor policies give meaningfully different outcomes:

- A reciprocal neighbor cooperates first, then copies the visitor’s preceding choice. Cooperation, retaliation and recovery are possible.
- An incentive follower assumes the visitor cooperates and compares its immediate cooperation and racing payoffs. Verification can change its choice; monitoring without a penalty only adds cost.
- A committed cooperator always cooperates. The visitor can exploit this commitment under suitable payoffs.

Controls can change between rounds. Each result snapshots the settings and policy actually used, so changing terms never rewrites old scores. The payoff matrix always reflects current terms; highlighted coordinates identify the latest choice pair. The score chart and round ledger reflect historical terms. Starting a fresh season clears history but retains current terms.

The model assumes perfectly observed choices, no false positives, a shared detection parameter and effective penalty enforcement after detection. It omits bargaining, legitimacy, coalitions, private information, capabilities and many other real-world factors. The source links point to `verification-mechanisms`, `international-safety-2026` and `ai-control`; they do not claim these papers endorse the toy’s payoff values.

## Validation evidence — 2026-10-21

- Focused strict TypeScript check passed for the component, model and empirical research catalog with Vite client types. The repository-wide check is separately blocked by existing missing/conflicted cinema/show modules; these files do not claim to repair those modules.
- All nine model tests passed. Coverage includes indistinguishable training observations, distinct diagnostic interventions, monotonic candidate elimination, all exposed treaty-slider combinations, symmetry, verification costs, policy changes, retaliation/recovery, exploitation, and preservation of historical terms.
- Local Chromium browser checks used `NO_APP_COPY`, reduced motion and a disabled provider endpoint. The actual `/explore/#/mirror` flow recorded the familiar non-diagnostic observation, then three diagnostic tests, reached one surviving candidate, and followed a real research deep link.
- The actual treaty flow played six choices, checked disabled completion controls and the historical ledger, restarted, and verified both cooperation under the verified-pact/incentive-follower settings and breakdown after switching to high temptation.
- Both rooms were rendered and screenshotted at 1440, 390 and 320 pixel viewport widths. Document width matched viewport width in all six cases, with no page errors. The optional complete-rule tables intentionally scroll within their own containers; no page-level horizontal overflow occurred.
- Desktop Mirror and mobile Treaty screenshots were visually inspected. The inspection found a beacon label inheriting the SVG default black fill; its fill was corrected to the existing muted light color. Controls, matrix and results remained within their panels. Additional screenshots include the completed treaty and expanded historical record.
- A final focused 320-pixel check confirmed exact quarter-credit display (`+8.25`), no horizontal page overflow, and the beacon label’s light computed fill. Instrument-only screenshots were inspected for readable controls and matrix cells. The blue seed uses the museum’s blue accent rather than its green-teal accent so the named attribute matches its appearance.

Screenshots and the bounded one-off browser script live under `/tmp/frontier-*` as session QA evidence, not public application assets. Rendered evidence is local browser evidence; no physical-device usability study or independent reproduction of cited AI experiments is claimed.
