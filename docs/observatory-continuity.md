# Follow a question across rooms

The Observatory's five learning trails now carry their trail and stop IDs in the hash URL. A room shows a compact return link and, after the experience, an explicit next-stop action. Internal research and argument detours retain the same originating stop. Returning to the trail selects that stop and makes the introductory action resume it. Opening the next stop changes the context deliberately; the global room navigation and “Explore without a trail” leave it.

This is navigation context, not a completion record. No new persistent storage is used. Opening, revisiting, or reaching the last page does not award learning credit. Existing completed activities and checked answers remain the only sources of the existing activity markers.

## Reading and orientation

- On phones and tablets, the header opens a complete 16-room directory. Its native disclosure supports keyboard entry, Escape and focus restoration. Desktop retains the compact primary navigation.
- The research collection initially shows 12 scan-friendly records. Visual summaries and evidence limits open on demand. Readers can reveal 12 more or every matching record; the first newly revealed record receives focus. Selecting a field in the introductory diagram focuses the matching results.
- During a visit to the research room, opening a dossier preserves the collection's filters, search, order, comparison and visible batch. Returning to the collection focuses the chosen study. This is in-memory state; a full reload or leaving the research room starts a fresh collection view.
- The argument map keeps its selected node horizontally in view and provides direct neighboring-premise buttons. Withholding a premise still changes only the authored dependency trace, not the visitor's recorded opinion.
- The skeptical questions precede an optional reasoning-practice disclosure. Search examples correspond to terms in the actual question corpus.

## Verification

`journey-context.test.ts` checks every authored trail destination, exact return and next-stop links, invalid context, external source preservation and legacy routes. The existing journey and neural-bridge browser suites cover their context-bearing links and retained learning behavior. Keyboard activation of a nearby premise moves focus to the newly selected graph node. The research suite covers the bounded initial collection and explicit access to all 43 records and source links.

`tools/observatory/continuity-browser-test.ts` exercises cross-room navigation, collection browsing, the mobile directory and selected map nodes in isolated Chromium. All API routes are disabled or stubbed during these checks. Screenshots and result receipts belong under ignored `out/observatory-qa/`; they are local synthetic evidence, not a public deployment or an educational outcome study.
