# Observatory visual direction

The entrance and learning rooms share an optical laboratory language: deep neutral surfaces, pale silver control surfaces, directional violet and ice light, sculpted objects and quiet readable typography. Room identity comes from composition and lighting; chart colors and scientific meanings remain local to each instrument.

## Editable parts

- `src/site/MainLanding.tsx` and `main-landing.css`: musical entrance layout and links. Playback is separate.
- `src/observatory/ObservatoryHome.tsx` and `observatory-home.css`: first experiment, question selector and learning invitations.
- `LuminousField.tsx` and `luminous-field.css`: authored optical ribbon with projected shaded geometry. It is decorative, not a model or a research result.
- `specimen-optics.tsx`: lazily loaded, demand-rendered Three specimens. Swaps use finite transitions; visibility, reduced motion and disposal are handled by the renderer. `specimen-instrument.tsx` supplies matching SVG fallback and the program choices. `same-answer.css` contains the surrounding controls.
- `spectral-theme.css`, `room-atmosphere.tsx` and its stylesheet: shared shell and room lighting. Atmosphere is clipped independently of content and focus outlines.
- `argument-instrument.css` and `court-desk.css`: argument graph and evidence desk surfaces. Existing inference and evidence boundaries are retained.
- `MonitorScanner.tsx` and `monitor-spectrum.css`: the research monitor's score field. Every row is one of the existing 24 authored cases. Horizontal position is the first score, or the maximum score when either monitor may flag. The draggable light line is the actual cutoff. Answer-key shapes and colors appear only after the audit.

## Boundaries

This pass adds no provider calls, new research claims, dependencies or hosted jobs. It changes no neural training mathematics, learning credit rules, song assets, cinema rendering or playback. Decorative light never represents confidence, probability or model activity. Existing exact-count outcomes and source links remain inspectable.

Verification records for this pass live in the ignored `out/observatory-qa/prismatic-*` folders. Visual review is distinct from functional tests; passing local checks does not establish learning effectiveness with real visitors or flawless design.
