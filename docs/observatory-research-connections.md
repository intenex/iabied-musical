# Research connections atlas

The atlas at `#/research/connections` is an alternate entrance to the research library. The collection at `#/research` remains available directly. It presents a small neighborhood around one premise or one study, with readable cards and the selected study’s method, limitation, reading depth, and original source alongside the connections.

## Reading the map

- The six field buttons use the actual category counts from the selected corpus. Each small dot in the desktop field overview represents one study. A field is a browsing filter.
- Dotted amber lines mean that the study’s authored `claimIds` associate it with an argument premise. They indicate editorial relevance to that question. They do not indicate whether a study confirms or challenges the premise.
- Solid teal lines mean that at least one of the two studies names the other in its authored `relatedIds`. These are editorial reading suggestions, navigable in either direction. The model retains which study authored each suggestion in `authoredBy`.
- No connection is created from a shared field, shared premise, date, priority, or similar wording. Position, distance, and line weight carry no measurement. The map does not represent citation counts, causality, consensus, link strength, or estimated risk.
- A premise view shows at most four studies per page. A study view shows at most three premises and three related studies at once. Page controls retain access to the rest. Source-library reading order is preserved; this is not a ranking of evidential strength.
- The header counts every premise in the argument. The filter status counts only premises with a study connected in the current view. A premise with no linked research in the selected library is not evidence that no relevant literature exists.

## Interaction

Search and field selection constrain study membership. The premise and study selectors provide direct navigation to every matching record. Opening a card changes the focus of the map; its heading receives keyboard focus. Arrow keys move between map cards, and Enter opens the focused card. Every card also remains reachable with Tab.

When a search hides a selected study’s authored neighbors, the atlas names the number hidden and provides a button to clear those filters while retaining the selected study. An empty view offers a reset. Reset returns to all fields and the generalization premise.

At narrow widths, the selected result and its method, limitation, and source precede further connections. Connected cards become a vertical branch with the same line semantics. Additional findings and sources are available through a native disclosure and the full dossier. Original sources open directly in a new tab.

## Component boundary

`ResearchConnections` is a self-contained page with one `h1`. It accepts optional `initialStudyId`, `initialClaimId`, and `onBrowseCollection` props. Invalid initial IDs fall back to the generalization premise. It imports the existing research corpus and argument content and introduces no provider calls, network requests, persistence, dependencies, or scheduled jobs.

The graph builder reports dangling and self references and omits them from the graph. The corpus tests require that the real library has no such references. The builder combines reciprocal reading suggestions into one connection without discarding authorship.

## Verification

Run from the repository root with Node 22 or newer:

```sh
node --import tsx --test src/observatory/research-connections-model.test.ts
node node_modules/typescript/bin/tsc -p tsconfig.observatory.json --noEmit
node --import tsx tools/observatory/research-connections-browser-test.ts
```

The browser check defaults to `http://localhost:5188/explore/#/research/connections`. `OBSERVATORY_QA_URL` changes the application base; `OBSERVATORY_CONNECTIONS_QA_URL` overrides the complete route. It launches isolated Chromium with the repository’s `NO_APP_COPY` flag, blocks all API routes and external HTTPS requests, and closes the browser after the run.

Model checks cover exact authored edges, missing references, one-way and reciprocal suggestions, avoiding fabricated edges, filtering, and complete bounded pagination. Browser checks cover corpus counts, every page of a premise’s studies, selection, arrow/Enter navigation, focus, source and dossier destinations, actual method and limitation copy, filters, empty reset, revealing hidden neighbors, and readable layout at 1440, 1024, 768, 390, and 320 pixels.

Browser screenshots and a JSON result record are written to ignored `out/observatory-connections-qa/`. Verification is local synthetic interaction with the existing authored content. It does not re-audit the scientific sources or demonstrate user comprehension.
