# Spectral Observatory design

This visual pass applies a shared art direction to the main entrance and Observatory: restrained spectral light, dark glass, sharp material edges, clear type, and more substantial working instruments. Scientific colors, scales, sources, model calculations, stored progress and provider behavior retain their original meaning.

The new `LuminousField` is an authored vector sculpture. It is decorative, hidden from accessibility APIs, and deliberately outside every scientific plot. Its geometry is computed once at module load, with no requestAnimationFrame loop, animation, canvas, external asset or network request. Every rendered instance has unique SVG paint IDs. A clipped wrapper keeps the main entrance's decoration from creating sideways scrolling, while leaving controls and keyboard focus outlines unclipped. Mobile reduces background intensity; forced colors hides it entirely.

`spectral-theme.css` is loaded after the existing optical theme. It changes the app shell, navigation rail, typography, common instrument frames, native controls, research cards and argument surfaces. It leaves light paper inserts and chart-specific palettes alone. The root musical entrance changes are confined to `MainLanding` and styles scoped to `.ml-landing` or `.app:has(>.ml-landing)`. Songs, audio, show playback, cinema components and rendering remain outside this pass.

The home experiment retains independent shape, material and position variables, keyboard controls, optional predictions, explicit rule disclosure and exact observed results. The Neural Workshop invitation retains its actual sigmoid computation, now shown on a live plotted curve. Its visual response is driven directly by the native input slider.

Chapter two now has a compact causal network instrument. The selected activation, signed outgoing contribution, remaining routes, output bias, sigmoid and combined output field share the same underlying model and input. Its learning contract and verification are documented in `observatory-network-builder.md`.

## Review and verification

Review uses separate builders and fresh independent critics. Evidence is kept in the ignored `out/observatory-qa/` directory, under `spectral-design-gauntlet`, `optics-runtime-review`, `visual-redesign`, and `thirteenth-release`.

The design critic inspected actual rendered pages at 1440, 768, 390 and 320 CSS pixels: both entrances, research and a study, the argument workshop, Wish Machine, neuron, network, transformer, learning progress and private notes. Its first pass found a 320px decorative overflow, dense background linework behind body copy, tiny network coordinate labels, and overdecorated output collectors. Those findings drove bounded decoration, reduced background contrast, larger labels and simpler collector framing. Functional checks use native keyboard actions, exact experiment results, focus and route transitions, isolated local storage, and blocked provider requests.

These are local browser and computational checks. They do not establish public deployment, physical-device performance or educational efficacy. This pass introduces no hosted jobs, paid calls, dependencies or changes to cost controls.

## Physical specimens and fallback

The star and circular lens are real, procedurally constructed Three.js meshes with studio illumination. The star has a bevelled extrusion and raised gold facets; the lens has separate circular optics. The helper loads Three dynamically after entering the viewport. It draws only for initialization, resize, control changes or visibility restoration, caps pixel ratio at 1.75, and releases GPU resources and its context on unmount. It adds no continuous rendering loop. The existing short SVG signal transition is bounded and suppressed for reduced motion.

The sibling SVG remains the semantic scene and the complete fallback for unavailable or lost WebGL contexts and forced colors. Shape, color, placement, observed choices and accessible descriptions remain synchronized. An independent runtime critic verified actual emitted pixel colors and occupancy for all four experimental configurations, rather than relying only on data attributes. It also exercised lazy import races, synthetic background visibility, offscreen suppression, context loss/restoration, route reentry and an injected initialization failure. This prompted cleanup registration before setup and a visibility recheck after the asynchronous import.

Final local production checks: full TypeScript/build; 184 deterministic tests; 177 homepage assertions; 20 main-entrance groups; 84 native network parameter cases over four widths; 24 experience, 11 visual-learning and eight neural-bridge groups; and three controlled-streaming groups. Independent optics verification passed 33 runtime cases plus four lazy-loading races, followed by 12 checks against the production build. Source hashes bind the reviewed files to the copied release source. No AI provider requests were made by these checks.
