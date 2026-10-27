# Homepage reaction camera — Wave125

## Authored change

Chapter 2 establishes the room and the offer/acceptance, then approaches from the child's side to a substantially closer two-face shot by chapter second 4.8. This retains the folded child silhouette and the adult's concern, while allowing the foreground paper to leave the frame after its establishing beat. Opening, usefulness, and empty-room camera phrases retain their existing authored paths.

Chapter 3 keeps its original tablet/contact framing while waiting. The optional third `homeShot` argument, `{ stopRequested, requestElapsed }`, follows the same retained request clock as the family. The response clock is `max(0, min(requestElapsed, elapsed - 1.85))`: no early request can bypass the physical tap. The camera holds for the first 1.10 response seconds, approaches the adult-side reaction over 2.70 seconds, and then holds. Late requests begin from the current waiting camera without a cut; paused request elapsed remains zero until the retained clock advances. The root-owned renderer must supply these same request values to camera and family.

The two final views have distinct lateral directions and higher targets. Chapter 2 final eye/target/FOV: `[-.22, 2.20, 2.88] / [-.18, 1.91, .58] / 34`. Chapter 3 reaction: `[.46, 2.23, 2.83] / [-.13, 1.94, .61] / 34`. Focus stays at the actual front facial planes around world z `.64`; it does not remain on the tablet after attention moves to the family.

## Fresh local verification

Pinned Node 22.23.0, `node --import tsx --test src/observatory/home-cinema/camera.test.ts`: **10/10 passing**, approximately 7.2 seconds. This is pure geometry/model verification, not a build, GPU result, screenshot, or visual acceptance claim.

The tests project every visible mesh vertex in each complete face group, including ears, cropped hair and the adult bun. Both delivered aspects are covered: `691.421875 / 416.8828125` and `356 / 296.6640625`. Samples cover chapter 2 seconds 0–20 and request response seconds 0–20 for requests beginning at chapter seconds 0, 12, 24 and 70. All tested head vertices stay within 98% normalized frame bounds. During the pre-close request hold the actual tablet target and both adult hand origins remain inside the frame. Opening drawing landmarks, recognition hand landmarks, and the existing ending paper/chair requirements remain tested in their narrative phases.

Request continuity tests sample 0.01-second steps through early and late requests, bounding pose increments and changes in velocity through the hold/approach boundaries. Input sanitization, immutable authored shots, finite settled holds, and paused/seek family offsets remain tested.

At chapter second 24, request elapsed 5.7 for chapter 3, projected bounds of the same actual head geometry compare as follows against the fixed Wave124 held cameras. Area means the projected bounding rectangle of the head, not newly created facial detail:

| Shot | Head | Projected head area gain | Height in 296.664px phone scene |
| --- | --- | ---: | ---: |
| Chapter 2 recognition | Adult | 72.0% | 144.3px / 48.6% |
| Chapter 2 recognition | Child | 87.8% | 144.5px / 48.7% |
| Chapter 3 requested reaction | Adult | 73.2% | 148.4px / 50.0% |
| Chapter 3 requested reaction | Child | 94.8% | 138.2px / 46.6% |

Tests require at least 65% projected area gain for **each** head in both aspects, at least 42.5% frame height per head, and focal depth within .25 world units of each actual front facial plane. These are genuine phase-specific replacements for the former requirement that foreground drawing marks remain visible throughout every emotional shot.

## Visual evidence and remaining limits

Before authoring, inspected Wave124 `canonical-desktop.jpg`, `candidate-2-phone-paused-ch3.jpg`, and request frames 36/71 at their saved native sizes, plus the independent Wave124 art review. Those show the room/table occupying much of the emotional shot. This change intentionally spends more of the delivered frame on the two heads after contact.

Candidate native screenshots and continuous motion remain root/independent-critic acceptance gates. Projection does not prove eyelid/iris quality, expression readability, cheek separation, lighting quality, sustained FPS, or comparison with the finished films. The held chapter 3 view before a request remains wider on purpose so a late or paused request can still establish its real contact. The camera does not create a new acting pose, and no face geometry, renderer performance model, homepage copy, CTA/layout, song/audio/player/film code, or hosted job is changed by these three camera-owned files.

No build trees, exports, downloads, temporary scripts or retained intermediates were created by this camera work. Only source, tests, and this diagnostic document are retained.
