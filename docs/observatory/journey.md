# Learning journey

The `#/journey` route connects existing experiences through five suggested paths. A prominent opening action goes directly to the next unrecorded stop’s room, so beginners can begin without scrolling through the map. Each path has five open stops; prerequisites are recommendations rather than locks. The first two paths and their prerequisites collectively reach all ten Neural Workshop chapters, including the text-model and learned-dictionary instruments. A selected stop offers plain language, conceptual connections and an optional source trail, plus an activity to try and a serious objection to inspect.

`journey-model.ts` owns editorial paths and their links. `Journey.tsx` renders the interactive route and reads the existing learning and notebook stores. It creates no new storage key, provider request, dependency or hosted job. Sources reuse this edition’s research records, original links and evidence limits; the paths are a curated introduction, not an exhaustive review.

Markers distinguish an explored room, an attempted related question and a correct answer on that question. Visiting or reading a page adds no marker. All attempt IDs belong to existing registered questions, and no attempt counts toward multiple stops within one path. A source’s appearance in two paths does not imply two independent pieces of evidence. No marker estimates mastery, agreement, intelligence or real-world safety.

Verification on 21 October 2026:

- Four model tests validate every source, destination, objection, checkpoint and attempt ID; all ten chapter links; separate activity states; zero-timestamp successes; rejection of unknown/mismatched records; and the absence of duplicate attempt mappings within a path.
- `tsc -p tsconfig.observatory.json --noEmit` passes. The full site also builds and typechecks in the isolated release checkout; unrelated missing/conflicted cinema files remain in the shared development checkout.
- `tools/observatory/journey-browser-test.ts` passes against both the local development server and built production preview with isolated browser storage and API calls blocked. It covers every stop across all five paths, explanation depth, real launch links, keyboard focus, endpoint controls, document/label fit and an introductory action before 1000 CSS pixels at 1440, 768, 375 and 320 pixels.
- A real optional `drill-proxy` answer marks one stop, persists across reload and changes the recommended unrecorded question. Merely opening each route leaves activity at zero.
- Desktop and phone screenshots were inspected. Phone route curves and spacing were adjusted to keep lines away from labels and the final label above the legend.

Screenshots and the machine-readable local result are in `out/observatory-qa/journey/`. These checks demonstrate local behavior, not production deployment or testing with novice learners.
