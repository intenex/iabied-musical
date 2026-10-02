# No. 02 "And Yet" r2 polish + reusable "pixel-perfect" systems: live backlog

**Status: open, parked.** The user asked for this on 2026-10-02 (after No. 08 shipped), expecting it to span sessions: "we won't finish this up, we will likely work on the next video first so just make sure this is well documented for whatever future session comes back to this."

The goal is to take No. 02 from "really good" to 10/10, and to fix the *class* of each bug with a reusable system so every film benefits. The user said: "everything is really good we just want the quality to be 10/10 and we're almost there just turn up the notch a few more gears."

**This supersedes the old redo plan** in `docs/storyboard-02.md`, which called for real animal models and was paused. The user now says the gods' pieces are fine as they are ("we don't necessarily need to replace with real models"). Only the specific items below change.

Film: `src/cinema/songs/andyet/` (video id `andyet-3d`, edit map `EDIT.md`). Heroes: `src/cinema/heroes/godtable.ts`, `cards*.ts`, `pieces*.ts`, `lightplayer.ts`. The user's screenshots, one per item: `docs/img/feedback/02-and-yet/`.

## The ten items (the user's words, then the plan)

| # | Screenshot | The user said | Plan | Reusable system? | Status |
|---|---|---|---|---|---|
| 1 | `01-god-avatars.webp` | "these god avatars are way more sleek and accurate looking right now they look really simplistic and we want them kind of like the shoggoth level of sophisticated" | Rebuild the six god masks at the `heroes/shoggoth.ts` level: raymarched SDF sculpture with real material, rim light and subsurface, each god's identity carried in its form (tiger stripes and fangs, redwood bark and rings, scorpion carapace and stinger, whale baleen and flukes, bacteria flagella and membrane, smallpox capsid) | A mask-sculpt kit on the `pieces-sculpt.ts` SDF primitives | open |
| 2 | `04-card-text-overflow-and-seal.webp` | "the letters and words don't fit correctly on the cards this is a very common mistake made throughout many videos so we want to find a systematic way to check this, account for it, and fix it" | **(a)** Kit helper `fitText()`: measures, wraps and shrinks text to a box with padding. Every card, label and plate uses it. **(b)** It records every overflow in a registry the render harness prints, so overflow shows up as a QA failure. **(c)** Fix And Yet's cards with it, then sweep the other films | **Yes**: `src/cinema/kit/fit.ts`, plus a check in the quality-bar checklist and the builder brief | open |
| 3 | `02-ape-hand-moves-ape.webp`, `03-hand-knocks-table.webp` | "The hand knocking the table and the hand moving the ape right now is really robotic and not really natural feeling we want it to look a lot more natural in the movement" | **(a)** A natural-motion kit: anticipation, overshoot and settle, follow-through, arcs, per-finger delay and secondary motion, all as pure functions of time. **(b)** Re-key the knock (lift, accelerate, contact squash, a small recoil, fingers trailing) and the reach (arc path, wrist leads, fingers open before the grip and close in sequence, a lift with weight) | **Yes**: `kit/anim.ts` gains `reach()`, `knock()` and spring helpers | open |
| 4 | `04-card-text-overflow-and-seal.webp` | "the moving of the Brains: None card on top of the Touch the Sky 300ft card here the stamp of the redwood god goes on top of the Brains: None card though it should be below simple fix" | Layer the seal with its own card: render order and depth follow the card's stack index, so a later card covers the earlier card's seal | Partly: a stacking rule in `cards.ts` (a seal inherits its card's stack order) | open |
| 5 | `05-evolved-human-brain.webp` | "the pieces of each god are actually fine ... I think the main thing is the fully evolved human ideally looks more like a modern day human" | Re-sculpt the human piece as a modern person (proportions, hair, clothes silhouette: trousers, shirt, shoes), keeping the heirloom-piece material | The modern human sculpt is reused by items 5 and 6 | open |
| 6 | `06-human-vs-beaver.webp` | "when we're comparing the human to the beaver it should be a lot more modern human looking" | Use item 5's modern human in v2's beaver comparison | — | open |
| 7 | `07-steering-hand.webp` | "The hand and the steering wheel could be a lot more sophisticated looking too" | A detailed wheel (leather-wrapped rim with stitching, a turned brass hub, spokes with chamfers) and a better hand (anatomical knuckles, nails, skin shading instead of contour stripes, a real grip wrapping the rim) | Shares item 3's hand rig | open |
| 8 | `08-seven-fingers.webp` | "The six finger hand actually has 7 fingers fix that" | Draw a thumb plus five fingers, six digits in all. Add a comment so it isn't "fixed" back | — | open |
| 9 | `09-hand-through-card.webp` | "the hand goes through the card ... please make sure slip ups like this don't happen happens every time the hand deals a card" | **(a)** A contact rule: a card in hand is parented to a grip frame between thumb and fingers, and the fingers' SDF stays outside the card's slab. **(b)** A QA probe that samples hand-vs-card distance on every frame of a deal and fails if they intersect | **Yes**: `kit/contact.ts` (grip frames and an intersection check) | open |
| 10 | `10-ai-player-move.webp` | "Every time the AI god moves with its hand it's really weird looking and unnatural maybe think of a different way to represent the AI player or the hand movements at least" | Rethink how the AI player acts on the board. Options: (a) the AI doesn't use a hand at all, and pieces move themselves along ruled lattice paths (it doesn't need hands, which echoes No. 08); (b) a lattice hand built with item 3's natural-motion kit; (c) light that "pours" onto the board. Recommend (a) | Uses item 3 if a hand stays | open |

## Order of work (for whoever picks this up)

1. **Quick fixes:** item 8 (finger count) and item 4 (seal layering).
2. **The text-fit system (item 2):** `kit/fit.ts` plus a QA hook. Apply it to And Yet first, then sweep the other films' cards and plates (Nos. 01, 03–08), and add the rule to `docs/08-quality-bar.md`'s checklist and `docs/14-builder-brief.md`.
3. **The contact system (item 9).** Then **the natural-motion kit (item 3)**, and use both in the hands that knock, reach and deal.
4. **The bigger sculpts:** god masks (item 1), modern human (items 5 and 6), steering wheel and hand (item 7), the AI player (item 10).

Items 1, 5–7 and 10 suit parallel builders, briefed with `docs/14-builder-brief.md`, owning the heroes above.

5. **Re-release** as `out/films-site/and-yet/r2` per `src/cinema/songs/andyet/EDIT.md`. And Yet uses the real models listed in `docs/models.md`, so symlink `assets/models` into the worktree.

## Log
- 2026-10-02: backlog written and screenshots saved.
