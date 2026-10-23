# AI Control routing instrument

Replaces the full `ai-control` dossier's generic three-step illustration with an operated code-routing explanation. Compact collection previews retain their existing treatment. No records, providers, dependencies, hosted jobs or persistence were added.

The reader chooses one of the original paper's four editing thresholds and follows an illustrative submission by suspicion rank. The physical rack, active branch, destination and explanation change together. The original code, trusted edit and scarce audit are distinct. The audit branch describes conditional detection and switching to trusted code for future tasks; it does not automatically infer sabotage from suspicion.

## Primary evidence and limits

Verified 23 October 2026 against [Greenblatt et al., arXiv v5](https://arxiv.org/html/2312.06942v5): §2, §3.5, Table 7 and §5.1. The published editing thresholds and safety / scaled usefulness pairs are 5%: 73/97; 10%: 85/96; 20%: 92/94; 50%: 96/89. No efficacy is interpolated. The optional scatter plot connects published points only as a visual guide and explicitly labels its zoomed axes.

Safety is estimated zero-backdoor success over a 5,000-problem sequence against tested attacks. Usefulness is separately evaluated without the attack policy, normalized between GPT-3.5 (22% raw correctness) and GPT-4 (54%). Neither is an ordinary real-world safety probability. GPT-3.5 is assumed trusted, while high-quality trusted labor is simulated with a separate unmodified GPT-4 channel. Auditing was unusually effective in this testbed. Development/evaluation reused 1,500 problems; 5,000-problem sequences were resampled. The interface exposes these assumptions and never calculates a substitute rate when they are questioned.

The 100 slots are an authored reference ordering illustrating thresholds calibrated on ordinary model output. They are not the experimental denominator or a claim that attack traffic splits in those proportions. The 2% audit allowance stays separate from editing. The rack omits the initial ten free audits and subsequent stopping / budget dynamics; the evidence details state this explicitly.

## Visual bar

Operated [Seeing Theory's conditional probability explorable](https://seeing-theory.brown.edu/compound-probability/index.html): selecting A changes event geometry and its quantitative view. The applicable bar is that a control changes a visible mechanism and consequence together. Reference screenshots and the original 390/1440 dossier screenshots are under `out/observatory-qa/fifty-fourth-evidence/`.

## Verification

`ai-control-routing-model.test.ts` checks every reported pair, conservation of all 100 illustrative slots, strict cutoff boundaries, constant 2% audit share and a single submission changing route. `fifty-fourth-evidence-browser-test.ts` exercises the live UI at 320/390/1440, checks route and rack geometry, keyboard use, primary links, retained estimates under skeptical inspection, forced colors, overflow, console errors and storage isolation. All product browsing blocks external requests, API calls, non-GET requests and WebSockets. The reference uses a separate browser context. No live incident testing or model calls occur.

Normal-motion controls trigger a finite submission replay: original code travels through the selected branch and reaches its original, editing or audit destination. The code glyph changes at the review stage. Pause/resume and keyboard step controls are provided. Playback stops when the instrument leaves the viewport or the document is hidden. Reduced motion uses static manual steps. Rack colors and active route changes also transition only under normal motion. This is an authored method replay, not a recorded model trace. Evidence files are retained for independent review; no build output or dependencies are created by this change.

Independent review repairs: the default metric area now immediately defines usefulness as relative GPT-3.5-to-GPT-4 performance, not percentage correct. The attack-search assumption and a dedicated [Appendix F / F.1](https://arxiv.org/html/2312.06942v5#A6) link disclose that resampling retained only 1/12 of attack attempts, weakening the red team's selectivity and some rare-event coordination. Published values remain unchanged.
