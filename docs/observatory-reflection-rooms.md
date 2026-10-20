# Court of Possible Futures and Letter from Tomorrow

The two rooms are exported from `src/observatory/ReflectionRooms.tsx` as `ReflectionRooms({initial: 'court' | 'future'})`. Their scoped styles live in `reflection-rooms.css`. Intended routes are `#/court` and `#/future`; routing and home navigation are integrated separately.

## Court of Possible Futures

The visitor assembles three parallel lanes: the strongest case for taking the book’s concern seriously, the strongest challenge, and what evidence could change their mind. Nine premise cards span misgeneralization, strategic action in simulations, changes after fine-tuning, positive control results, interpretability progress, scalable oversight, uncertainty, benefits, and verification.

Selecting a premise opens its cross-examination: an editorial summary, an assumption needed to extend it, an evidence question, and primary-source previews with the study’s limitations. A premise can appear on multiple sides. There is no majority count, probability estimate, judge score, automated verdict, or required conclusion. Each lane has up to 1,000 characters of personal reflection. Cards can be removed independently. Export includes the assembled statements, personal notes, and deduplicated original-source links.

The board is held in component state until the visitor explicitly saves or exports. Clearing the current board clears this draft; saved copies are managed in Field Notes.

## Letter from Tomorrow

The visitor explores three authored conditional questions: whether oversight remains reliable, whether benefits are broadly accessible, and whether commitments can be checked. Each offers two contrasting conditions, and two presets select an intentionally hopeful or fragile sketch. Visitors can mix conditions.

The skyline, headings, and conditional prose are illustrative fiction. They do not represent a predictive model, a probability, an exhaustive scenario space, or a demonstration that the cited studies establish a whole imagined future. The room says this beside the illustration and again beside the research. Source links support narrower questions: weak-to-strong generalization, alignment faking, measured workplace benefits, open-model tradeoffs, verification proposals, and the international safety synthesis.

The letter is written by the visitor, with an optional recipient of up to 80 characters and a body of up to 6,000 characters. Prompts invite ordinary hopes, honest uncertainty, and an achievable personal choice. There is no AI generation, submission, email, or sharing function. Text export identifies the document as fictional personal reflection and includes the chosen conditions and original-source links.

## Local storage and data handling

- Drafts use local React state. They are not automatically saved, restored, or sent anywhere. Leaving the room or reloading can discard an unsaved draft.
- Explicit **Save to Field Notes** appends a snapshot through the existing `updateReflection` API under `iabied.observatory.notebook.v1`; it does not create a second store or replace unrelated notes.
- The append is rejected if the resulting reflection would exceed the existing 12,000-character limit. It reports the capacity issue rather than allowing the notebook parser to truncate the visitor’s writing.
- Duplicate snapshots are detected, and unchanged successfully saved copies cannot be repeatedly appended through the save button. Edits after a save are identified as changed.
- Browser storage failures are surfaced using the existing durable-storage status. The visitor is advised to export the in-memory copy.
- Export creates a local UTF-8 text download using a temporary object URL and revokes that URL afterward. It makes no network request.
- Clear removes only the current room draft. The interface links to Field Notes for managing saved copies.

These are browser-local controls, not a promise of encryption, cloud backup, or durable retention after browser-data deletion. The existing notebook’s storage semantics continue to apply.

## Source map

All references point to IDs in the shared research catalog. The rooms introduce no new empirical claims beyond bounded summaries of these entries.

| Premise or conditional question | Research IDs |
| --- | --- |
| Visible behavior and hidden rules | `goal-misgeneralization`, `sleeper-agents` |
| Recognizing strategic opportunities | `in-context-scheming`, `agentic-misalignment` |
| Fine-tuning and transfer | `emergent-misalignment`, `reward-hacking-generalization` |
| Layered control | `ai-control`, `anti-scheming` |
| Partial model understanding | `circuit-tracing`, `attention-qk`, `interp-illusions` |
| Scalable supervision | `weak-to-strong`, `weak-judge-oversight` |
| Warning signs and uncertain forecasts | `international-safety-2026` |
| Benefits and alternatives | `ai-benefits-productivity`, `ai-open-models` |
| Checkable commitments | `verification-mechanisms`, `nist-genai-profile` |
| Future oversight lever | `weak-to-strong`, `alignment-faking` |
| Future access lever | `ai-benefits-productivity`, `ai-open-models` |
| Future cooperation lever | `verification-mechanisms`, `international-safety-2026` |

## Verification

- A focused strict TypeScript check for `ReflectionRooms.tsx` and its dependencies passed.
- All 18 court-card source references and six future-condition source references resolve to known shared-catalog entries.
- Controls use native buttons, fieldsets, labels, and text inputs. Selected conditions and premise placements expose `aria-pressed`; status messages use live status regions. No action requires dragging, color recognition, a timer, or animation.
- Layout changes to one column on smaller screens. Decorative SVGs are hidden from assistive technology because adjacent text expresses their meaning. Reduced-motion styling removes the premise-card transform and transition.
- An independent agent verified both integrated routes against `http://localhost:5188/explore/` in isolated headless Chromium, following the repository’s `NO_APP_COPY` browser setup with reduced motion. This is local browser evidence with synthetic writing and isolated storage, not physical-device testing.
- Both rooms had zero page errors and no document-width overflow at **1440, 390, and 320 pixels**. The independent reviewer visually inspected Court at 390 and Future at 1440; the implementing agent additionally inspected the saved Court-320 and Future-390 screenshots. Responsive stacking and controls were legible without overlap in those inspected views.
- Court interaction verified: place the visible-behavior premise into the strongest-case lane, enter a synthetic reflection, save explicitly, navigate to Field Notes, and observe the persisted text.
- Future interaction verified: choose the fragile preset, change the benefits condition to create a mixed sketch, enter a synthetic recipient and letter, save explicitly, capture a download named `my-letter-from-tomorrow.txt`, clear the active draft, and revisit Field Notes to confirm the saved letter remains.
- The independent reviewer recorded **no API requests**, including no AI POST, during these flows and found no valid blocking issue in the note-save/source-reference code review.
- Screenshots: `/tmp/reflection-court-{1440,390,320}.png` and `/tmp/reflection-future-{1440,390,320}.png`. These are temporary local verification artifacts. A subsequent copy-only adjustment changed the letter footer to “Current draft · save a copy below” so the footer does not contradict the successful-save status.

### Focused storage-failure browser checks

`tools/observatory/reflection-storage-browser-test.ts` runs the two failure paths in separate, fresh Chromium contexts using the same `channel: 'chromium'` and `NO_APP_COPY` setup. All fixtures and letter text are synthetic. It blocks and records fetch/XHR, `/api/`, and non-GET/HEAD requests so unexpected service calls cannot silently invoke a provider.

1. **Near capacity:** Preload more than 11,900 characters of reflections plus existing position/completion metadata. An attempted letter save displays the storage-limit warning. The original serialized notebook remains exactly identical, the Field Notes view retains every original character, and the unsaved letter remains present and exportable.
2. **Refused write:** Seed a synthetic existing note, then replace `Storage.prototype.setItem` with a throwing implementation before the app imports its notebook store. Saving displays the memory-only/storage-unavailable warning. Existing durable data remains exactly identical, the in-memory Field Notes retain the original note plus the complete letter, and export preserves the recipient, all lines, accented characters, Japanese text, and the fiction boundary.

The bounded run passed **three checks**, including no API requests and no browser page errors. Report: `out/observatory-qa/reflection-storage-browser.json`. Warning screenshots and inspected synthetic text exports are saved beside that report. These deliberately simulated failure paths are local Chromium evidence; they do not assert how every browser or physical device handles storage failure.
