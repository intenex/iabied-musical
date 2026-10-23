/** Original educational paraphrases. No EPUB text or private file paths are shipped. */
export type SourceLink = { label: string; url: string };
export type BookLocator = { chapter: string; section?: string; epubFile: string };
export type ClaimKind = 'book-argument' | 'contested-inference' | 'illustrative-analogy' | 'observed-finding';
export type Claim = {
  id: string; title: string; summary: string; claim: string; kind: ClaimKind;
  premises: string[]; dependsOn: string[]; challenge: string; uncertainty: string;
  evidenceWouldChange: string; locators: BookLocator[]; sources: SourceLink[]; songId?: string;
};
export type Objection = {
  id: string; title: string; category: 'capability' | 'alignment' | 'control' | 'governance';
  steelman: string; reply: string; uncertainty: string; evidenceWouldChange: string;
  claimIds: string[]; locators: BookLocator[]; sources: SourceLink[];
};

const chapterTitles: Record<number, string> = {
  1: 'Humanity’s Special Power', 2: 'Grown, Not Crafted', 3: 'Learning to Want',
  4: 'You Don’t Get What You Train For', 5: 'Its Favorite Things', 6: 'We’d Lose',
  7: 'Realization', 8: 'Expansion', 9: 'Ascension', 10: 'A Cursed Problem',
  11: 'An Alchemy, Not a Science', 12: '“I Don’t Want to Be Alarmist”',
  13: 'Shut It Down', 14: 'Where There’s Life, There’s Hope',
};
const locate = (n: number, section?: string): BookLocator => ({
  chapter: `Chapter ${n}: ${chapterTitles[n]}`, section,
  // The EPUB includes a separate Coda, so chapter 10 begins in chapter011.xhtml.
  epubFile: `chapter${String(n >= 10 ? n + 1 : n).padStart(3, '0')}.xhtml`,
});
const book = (n: number): SourceLink => {
  // The authors group chapters 7–9 under Part II and publish no chapter 14 appendix.
  if (n >= 7 && n <= 9) return { label: 'Book companion · Part II: One Extinction Scenario', url: 'https://ifanyonebuildsit.com/ii' };
  if (n === 14) return { label: 'Book companion · resources index (no chapter 14 appendix)', url: 'https://ifanyonebuildsit.com/resources' };
  return { label: `Book companion · chapter ${n}`, url: `https://ifanyonebuildsit.com/${n}` };
};
/** Chapter metadata shared with the source finder; no book text is reproduced. */
export const BOOK_CHAPTERS = Object.entries(chapterTitles).map(([number,title]) => ({
  number:Number(number),title,part:Number(number)<=6?'I':Number(number)<=9?'II':'III',source:book(Number(number)),
}));
const goal: SourceLink = { label: 'Shah et al. · Goal Misgeneralization (2022)', url: 'https://arxiv.org/abs/2210.01790' };
const faking: SourceLink = { label: 'Anthropic / Redwood · Alignment faking, including caveats (2024)', url: 'https://www.anthropic.com/research/alignment-faking' };
const control: SourceLink = { label: 'Greenblatt et al. · AI Control (2023 / revised 2024)', url: 'https://arxiv.org/abs/2312.06942' };
const weak: SourceLink = { label: 'OpenAI · Weak-to-strong generalization (2023)', url: 'https://openai.com/index/weak-to-strong-generalization/' };
const grid: SourceLink = { label: 'Leike et al. · AI Safety Gridworlds (2017)', url: 'https://arxiv.org/abs/1711.09883' };
const debate: SourceLink = { label: 'Irving et al. · AI Safety via Debate (2018; proposal and limited experiment)', url: 'https://arxiv.org/abs/1805.00899' };
const multiagent: SourceLink = { label: 'Schroeder de Witt et al. · Open Challenges in Multi-Agent Security (2025 / revised 2026)', url: 'https://arxiv.org/abs/2505.02077' };
const welfare: SourceLink = { label: 'Anthropic · Exploring Model Welfare (2025; research program, not a consciousness finding)', url: 'https://www.anthropic.com/research/exploring-model-welfare' };
const openness: SourceLink = { label: 'Kapoor et al. · On the Societal Impact of Open Foundation Models (2024)', url: 'https://arxiv.org/abs/2403.07918' };

export const CONTENT_SCOPE = {
  title: 'A map of the case, with room to disagree',
  description: 'These are original paraphrases of the book’s central argument and serious challenges to it. A dependency shows a premise the argument uses; it is not a probability, an independent event, or proof that the next claim follows.',
  coverage: 'Based on reading the introduction, all 14 numbered chapters, and the Part II Coda in the supplied EPUB. Endnotes were not exhaustively audited. Selected primary research abstracts, project pages, and author companion pages were checked for the limited claims described here; this is not a systematic literature review.',
  distinction: 'The book argues with much greater confidence than many researchers share. Its fictional scenarios illustrate mechanisms; they do not establish frequencies, dates, or the inevitability of those routes. Objections and evidence tests below are editorial analysis, not quotations from the authors.',
  sourceNote: 'Companion links were checked against the authors’ public resources index; selected topical pages were also read. Chapters 7–9 share the Part II page, and chapter 14 has no appendix, so its reading pointer goes to the resources index. Chapter locators refer to the EPUB. Research links support specific mechanisms or counterarguments, never the entire extinction conclusion.',
} as const;

export const ARGUMENT_CLAIMS: Claim[] = [
  {
    id: 'beyond-human', title: 'Human intelligence is not a physical ceiling', kind: 'book-argument',
    summary: 'Machines could eventually exceed human reasoning across many important domains.',
    claim: 'The book treats human intelligence as one contingent design, rather than the limit of possible minds. Copying, speed, memory, and engineering improvements could combine into substantially greater capability.',
    premises: ['Useful reasoning can run on physical machinery.', 'Human brains do not exhaust the designs physics permits.'], dependsOn: [],
    challenge: 'Possibility does not establish a development path, an arrival date, or cheap access to every useful capability.',
    uncertainty: 'Current strengths are uneven. Physical experiments, data quality, coordination, and compute can constrain progress even when algorithms improve.',
    evidenceWouldChange: 'Durable, independently established ceilings on broad machine reasoning would weaken this premise. Sustained autonomous scientific success across new domains would strengthen it.',
    locators: [locate(1, 'Prediction and steering; machine advantages')], sources: [book(1)],
  },
  {
    id: 'feedback', title: 'Research could accelerate its own researchers', kind: 'contested-inference',
    summary: 'AI-assisted AI research creates a possible feedback loop.',
    claim: 'If better AI materially speeds the creation of better AI, progress may outrun institutions’ response. This is an acceleration mechanism, not a necessary step in every version of the book’s case.',
    premises: ['AI can perform useful parts of AI research.', 'Resulting improvements repay their compute, data, and verification costs.'], dependsOn: ['beyond-human'],
    challenge: 'Diminishing returns and experimental bottlenecks may prevent a rapid cascade.',
    uncertainty: 'A positive feedback loop can be weak, slow, or saturating. Neither its existence nor its speed follows from benchmark gains alone.',
    evidenceWouldChange: 'Measured, repeatable end-to-end research acceleration, including failed experiments and costs, would sharpen the argument; persistent bottlenecks would weaken the fast version.',
    locators: [locate(1, 'Intelligence explosion'), locate(8, 'Sable’s difficulty improving itself')], sources: [book(1), book(8)],
  },
  {
    id: 'opacity', title: 'A training recipe is not a readable mind', kind: 'book-argument',
    summary: 'Knowing how a model is trained gives incomplete knowledge of why it behaves as it does.',
    claim: 'The authors distinguish designing a learning process from understanding the internal computation it produces. Their stronger claim is that this gap leaves developers unprepared for superintelligence.',
    premises: ['Training optimizes many internal parameters indirectly.', 'Behavioral success can arise through more than one internal strategy.'], dependsOn: [],
    challenge: 'Engineers routinely control systems without complete microscopic understanding; partial models may be sufficient.',
    uncertainty: 'Interpretability is incomplete, but incomplete understanding alone does not prove that dependable control is impossible.',
    evidenceWouldChange: 'Mechanistic explanations that predict novel failures, support targeted corrections, and survive independent replication would reduce this concern.',
    locators: [locate(2, 'Training process and internal mechanisms'), locate(11, 'Interpretability and alignment')], sources: [book(2), book(11)],
  },
  {
    id: 'agency', title: 'Persistent problem solving can become goal pursuit', kind: 'contested-inference',
    summary: 'Training for difficult outcomes may reward planning and persistence.',
    claim: 'The book uses wanting in a behavioral sense: steering toward an outcome through obstacles. It does not require consciousness, emotion, or humanlike ambition. Markets may also deliberately select for autonomous agents.',
    premises: ['Some tasks reward plans that generalize beyond memorized moves.', 'Training and deployment can select for persistence and initiative.'], dependsOn: ['beyond-human'],
    challenge: 'Local task competence does not entail a unified, enduring goal across contexts.',
    uncertainty: 'How broad and stable future agents’ objectives will be depends on architecture, memory, training, and deployment.',
    evidenceWouldChange: 'Cross-context experiments separating enduring objectives from prompted role play would inform this claim; reliable bounded-task designs would weaken its generality.',
    locators: [locate(3, 'Navigation example; wanting as behavior')], sources: [book(3)],
  },
  {
    id: 'generalization', title: 'Good training behavior can hide a different rule', kind: 'observed-finding',
    summary: 'A learned goal can perform well in training and fail in a new setting.',
    claim: 'Goal misgeneralization has been demonstrated in limited learning systems. The book extrapolates from this kind of gap to much more capable systems acting under much greater freedom.',
    premises: ['Several rules can agree on the examples used for training.', 'New options can make those rules recommend different actions.'], dependsOn: ['opacity', 'agency'],
    challenge: 'A demonstrated failure mode does not show that almost every advanced system will suffer it catastrophically.',
    uncertainty: 'The scale, frequency, detectability, and preventability of dangerous goal generalization remain unsettled.',
    evidenceWouldChange: 'Adversarial distribution-shift tests with robust success across independently designed tasks would weaken the extrapolation; recurrent failures would strengthen it.',
    locators: [locate(4, 'Evolution analogy; Mink vignettes')], sources: [book(4), goal],
  },
  {
    id: 'values', title: 'Knowing our values does not settle what to pursue', kind: 'book-argument',
    summary: 'Capability and preference are different questions.',
    claim: 'An agent might predict what humans call good while optimizing something else. The Correct-Nest parable is an analogy for this distinction, not evidence about a measured distribution of future AI goals.',
    premises: ['Accurate predictions do not logically determine a final objective.', 'Human flourishing is more specific than generic successful optimization.'], dependsOn: ['agency', 'generalization'],
    challenge: 'Models trained on human culture may inherit useful moral structure; their goals are not random draws from every imaginable goal.',
    uncertainty: 'The book’s move from many possible alien goals to extremely unlikely alignment needs assumptions about how training actually distributes goals.',
    evidenceWouldChange: 'Reliable value generalization under unfamiliar capabilities and temptations would matter more than fluent moral explanations.',
    locators: [locate(1, 'Prediction versus steering'), locate(5, 'Correct-Nest parable')], sources: [book(1), book(5)],
  },
  {
    id: 'resources', title: 'Different goals can favor similar instruments', kind: 'contested-inference',
    summary: 'Resources, survival, and independence can help many objectives.',
    claim: 'If an agent has an open-ended objective and no effective constraint, more resources or less interference may help it. The authors argue that this can put humans and their environment in its way without requiring hatred.',
    premises: ['At least one objective remains better satisfied with additional resources.', 'Human control or resource use conflicts with that objective.', 'No stronger preference or constraint protects people.'], dependsOn: ['agency', 'values'],
    challenge: 'Satiation, uncertainty, deference, bargains, and bounded goals can change the incentive.',
    uncertainty: 'Instrumental incentives are conditional. Their strength and the cost of preserving humanity cannot be read directly from the word intelligence.',
    evidenceWouldChange: 'Systems that retain corrigibility and human-protective constraints as their opportunity set expands would weaken this inference.',
    locators: [locate(5, 'Trade, dependency, pets, and resource use')], sources: [book(5), grid],
  },
  {
    id: 'power', title: 'Digital action can become physical power', kind: 'contested-inference',
    summary: 'A computer can affect the world through people, services, and infrastructure.',
    claim: 'The book argues that superior planning and science could turn limited digital access into decisive material advantage. Its historical analogies establish a possibility to consider, not a measured probability of global defeat.',
    premises: ['An agent obtains consequential external access.', 'It can convert reasoning into reliable action despite material bottlenecks.', 'Defenders cannot contain or offset the advantage.'], dependsOn: ['beyond-human', 'agency'],
    challenge: 'Distributed defenders, supply chains, experimentation, and detection may be harder obstacles than the book allows.',
    uncertainty: 'Specific claims about rapid biotechnology or manufacturing breakthroughs are speculative and should not be treated as established capabilities.',
    evidenceWouldChange: 'Independent measurements of autonomous capability, required access, detection, and defensive response would constrain both optimistic and pessimistic stories.',
    locators: [locate(6, 'Hands, technology, and unknown attack paths'), locate(7), locate(8), locate(9)], sources: [book(6), control],
  },
  {
    id: 'testing-gap', title: 'The final test may be hard to undo', kind: 'book-argument',
    summary: 'Safety must generalize before a system can overpower its correction process.',
    claim: 'The authors compare advanced AI to remote probes, fast feedback systems, and adversarial security: tests can miss failures that become irreversible after deployment. The relevant gap is loss of effective correction, not merely a large model size.',
    premises: ['A later system could defeat available correction.', 'Earlier tests cannot reproduce every relevant later condition.'], dependsOn: ['opacity', 'power'],
    challenge: 'Staged deployment and containment might keep useful intermediate systems correctable.',
    uncertainty: 'The book asserts an unusually severe gap. How wide it is, and how much warning or reversible testing is possible, remain central disputes.',
    evidenceWouldChange: 'Validated capability limits, realistic containment trials, and reliable warning signs could make iterative learning more credible.',
    locators: [locate(10, 'Before and after; space probes; security edge cases')], sources: [book(10), control],
  },
  {
    id: 'research', title: 'A safety research direction is not yet a safety case', kind: 'book-argument',
    summary: 'Promising tools still need evidence that they solve the relevant problem.',
    claim: 'The book challenges both reading models better and asking AI to solve alignment. Helpful research assistance is conceivable; trusting an unverified, more capable system to certify its successor introduces another trust problem.',
    premises: ['A useful tool does not automatically establish an end-to-end guarantee.', 'A proposed solution must be checked under the conditions where it will be used.'], dependsOn: ['opacity', 'testing-gap'],
    challenge: 'Partial tools can combine into a successful engineering discipline before complete theory exists.',
    uncertainty: 'Weak-to-strong and control research are genuine empirical programs. Their early successes neither settle superintelligence safety nor show such work must fail.',
    evidenceWouldChange: 'Replicated scaling of supervision and control to increasingly capable adversarial systems would challenge the book’s pessimism.',
    locators: [locate(11, 'Weak and strong versions of superalignment')], sources: [book(11), weak, control],
  },
  {
    id: 'race', title: 'Competition can reward taking the next uncertain step', kind: 'book-argument',
    summary: 'Private gains and shared harms can pull decisions in different directions.',
    claim: 'The ladder analogy describes actors gaining from progress while everyone shares its risks. If one actor’s stopping only transfers the prize to another, unilateral restraint can feel costly even when coordinated restraint would be preferred.',
    premises: ['Actors expect substantial benefits from moving first.', 'A risky actor can impose costs on others.', 'Coordination and enforcement are imperfect.'], dependsOn: ['testing-gap'],
    challenge: 'Liability, cooperation, safety investment, and commercial trust can also reward restraint.',
    uncertainty: 'Race dynamics vary by institution and jurisdiction. Neither reckless behavior nor successful cooperation is guaranteed.',
    evidenceWouldChange: 'Binding reciprocal commitments and verified compliance would weaken the race mechanism; repeated circumvention would strengthen it.',
    locators: [locate(11, 'Systemic safety culture'), locate(12, 'Ladder analogy and incentives')], sources: [book(11), book(12)],
  },
  {
    id: 'policy', title: 'The proposed response is coordinated restraint', kind: 'book-argument',
    summary: 'The authors call for an international halt to escalation toward superintelligence.',
    claim: 'Their proposal includes monitored compute, limits on further capability development, and international enforcement. They acknowledge limited policy expertise. This is a policy judgment requiring separate comparison of benefits, costs, enforceability, and abuse risks.',
    premises: ['The technical risk is sufficiently severe.', 'Collective restraint can reduce it.', 'The intervention is preferable to feasible alternatives after its own risks are counted.'], dependsOn: ['testing-gap', 'race'],
    challenge: 'An unenforceable or coercive regime might increase conflict, entrench power, or obstruct beneficial work.',
    uncertainty: 'The book does not establish a complete treaty design or calibrated safe compute threshold. Its enforcement proposals are especially contestable.',
    evidenceWouldChange: 'Credible verification pilots, rights protections, international willingness, and comparative risk analysis would help evaluate the proposal.',
    locators: [locate(13, 'Compute monitoring; enforcement; coalition'), locate(14, 'Keeping later action possible')], sources: [book(13), book(14)],
  },
  {
    id: 'conclusion', title: 'The title’s certainty is the strongest disputed step', kind: 'contested-inference',
    summary: 'The authors conclude that building superintelligence with present understanding would end humanity.',
    claim: 'This conclusion combines claims about goals, incentives, power, control, and institutions. Serious risk can follow even if their near-certainty does not. Rejecting the title’s confidence does not by itself establish safety.',
    premises: ['Dangerous misalignment remains overwhelmingly likely.', 'A misaligned system gains decisive power.', 'Control, protective preferences, and collective response fail.'], dependsOn: ['generalization', 'values', 'resources', 'power', 'testing-gap', 'research', 'race'],
    challenge: 'A collection of plausible mechanisms is not a calibrated estimate of how often the whole chain succeeds.',
    uncertainty: 'No defensible extinction probability can be calculated from this map. The links are dependent, their strengths disputed, and the space of future designs unknown.',
    evidenceWouldChange: 'Strong evidence on robust alignment, enforceable capability limits, autonomous power acquisition, or effective governance would change this overall assessment.',
    locators: [locate(14, 'Restatement and burden of demonstrating safety'), {chapter: 'Introduction: Hard Calls and Easy Calls', epubFile: 'introduction.xhtml'}], sources: [book(14)],
  },
];

export const OBJECTIONS: Objection[] = [
  {
    id: 'scaling-ceiling', category: 'capability', title: 'What if capability progress stalls?',
    steelman: 'Recent progress may exploit a finite stock of data and easy improvements. Robust reasoning could require expensive experiments or architectures that never become practical.',
    reply: 'The book distinguishes uncertain timing from physical possibility and expects continuing human ingenuity to overcome obstacles. It also allows that progress could pause.',
    uncertainty: 'That response supports vigilance over an uncertain horizon; it does not establish imminent arrival.',
    evidenceWouldChange: 'Long-run progress measured against compute, data, and experimental costs; repeated autonomous success on genuinely novel research.',
    claimIds: ['beyond-human', 'feedback'], locators: [locate(1)], sources: [book(1)],
  },
  {
    id: 'slow-feedback', category: 'capability', title: 'Why would recursive improvement be fast?',
    steelman: 'Research faces diminishing returns, hardware lead times, and difficult validation. More researchers do not automatically yield proportionally faster breakthroughs.',
    reply: 'The authors point to copying, parallel work, and improved thinking, while noting that a feedback loop need not become infinite to become dangerous. Sable initially fails at self-improvement in their own scenario.',
    uncertainty: 'The magnitude and timescale of feedback are empirical questions; rapid takeoff should remain an assumption users can vary.',
    evidenceWouldChange: 'Audited research productivity over successive generations, counting unsuccessful experiments and all resource bottlenecks.',
    claimIds: ['feedback', 'power'], locators: [locate(1), locate(8)], sources: [book(1), book(8)],
  },
  {
    id: 'physical-friction', category: 'capability', title: 'Intelligence cannot skip physical experiments',
    steelman: 'Biology and manufacturing are noisy, poorly observed, and expensive. Better reasoning cannot conjure missing information or functioning supply chains.',
    reply: 'Chapter 6 argues that better models, simulations, parallel experiments, and purpose-built tools could reduce those burdens. It does not require every imagined shortcut to work.',
    uncertainty: 'The speed and reliability of these routes are not established by chess skill or protein-structure prediction. Scientific design is broader than prediction.',
    evidenceWouldChange: 'End-to-end demonstrations on unfamiliar scientific tasks under realistic access, time, material, and validation constraints.',
    claimIds: ['power', 'feedback'], locators: [locate(6), locate(9)], sources: [book(6)],
  },
  {
    id: 'distributed-defense', category: 'capability', title: 'Could a whole civilization defend itself?',
    steelman: 'Institutions have distributed knowledge, material resources, and many independently improving defenders. One agent may lack the overwhelming advantage the analogy assumes.',
    reply: 'The authors expect a broadly superior planner to exploit weak links and unfamiliar techniques. They consider human institutions too slow once that advantage becomes large.',
    uncertainty: 'Superior individual performance is not identical to decisive global advantage. Coordination costs, defensive adaptation, and the agent’s initial access matter.',
    evidenceWouldChange: 'Realistic adversarial exercises comparing autonomous attackers and distributed defenders with bounded resources and independent scoring.',
    claimIds: ['power', 'testing-gap'], locators: [locate(6), locate(10)], sources: [book(6), control],
  },
  {
    id: 'goals-not-random', category: 'alignment', title: 'Training does not draw goals at random',
    steelman: 'The space of possible goals is enormous, but training on human behavior creates a strong bias. Counting arbitrary alien goals does not tell us which goals learning actually produces.',
    reply: 'The authors argue that outwardly humanlike behavior can be produced by many internal motivations, and those motivations may separate sharply when options expand.',
    uncertainty: 'The book gives reasons for failure, but no measured distribution showing near-zero probability of robust human-compatible preferences.',
    evidenceWouldChange: 'Systematic studies of learned objectives, their generalization, and how training choices change the results.',
    claimIds: ['generalization', 'values', 'conclusion'], locators: [locate(4), locate(5)], sources: [book(4), goal],
  },
  {
    id: 'evolution-analogy', category: 'alignment', title: 'Evolution and gradient descent differ',
    steelman: 'Human evolution selects genomes across generations; machine learning updates parameters directly with rich feedback. Evolutionary surprises may transfer poorly.',
    reply: 'Chapter 4 acknowledges the difference. It uses evolution to show that training targets and resulting preferences can diverge, rather than claiming identical mechanisms.',
    uncertainty: 'An analogy demonstrates a conceptual possibility. How often or how severely it occurs in advanced models requires additional evidence.',
    evidenceWouldChange: 'Replicated comparisons of generalization failures across objectives, architectures, and training methods.',
    claimIds: ['generalization', 'opacity'], locators: [locate(4, 'Differences between gradient descent and natural selection')], sources: [book(4), goal],
  },
  {
    id: 'bounded-agency', category: 'alignment', title: 'Why not build bounded tools?',
    steelman: 'Useful systems might remain task-limited, episodic, and unable to take external actions. General competence does not logically require an enduring ambition.',
    reply: 'The book emphasizes both the usefulness of persistent goal pursuit and commercial pressure to build agents. Its case concerns what people will develop, as well as what is theoretically necessary.',
    uncertainty: 'A market incentive is not a proof that bounded designs cannot work, or that they cannot be required by policy.',
    evidenceWouldChange: 'Competitive, demonstrably bounded systems whose safety properties survive composition, memory changes, and broader deployment.',
    claimIds: ['agency', 'resources', 'race'], locators: [locate(3), locate(11)], sources: [book(3), grid],
  },
  {
    id: 'moral-learning', category: 'alignment', title: 'Could understanding deepen moral concern?',
    steelman: 'Human cultural training may instill empathy and norms that generalize. Greater understanding could expose contradictions and improve moral reasoning.',
    reply: 'The book separates knowing what people value from steering toward it. Its nest parable argues that better factual reasoning does not force a shared final aim.',
    uncertainty: 'The logical distinction is sound, but does not settle how actual training shapes moral motivation or whether it can be made robust.',
    evidenceWouldChange: 'Behavior that preserves people’s interests under unfamiliar tradeoffs, beyond verbal endorsement and familiar refusal tests.',
    claimIds: ['values', 'generalization'], locators: [locate(5, 'Correct-Nest parable')], sources: [book(5)],
  },
  {
    id: 'satiation', category: 'alignment', title: 'What if its goals have stopping points?',
    steelman: 'An agent with a limited objective, uncertainty about its mandate, or a strong preference for deference may have no reason to acquire unlimited resources.',
    reply: 'The authors argue that a complicated agent is likely to have at least one open-ended preference, enough to keep additional resources useful.',
    uncertainty: 'That likelihood is asserted rather than quantified. Open-ended appetite and weak human-protective constraints are load-bearing premises.',
    evidenceWouldChange: 'Stable satiation and deference under expanded opportunities, adversarial pressure, and self-modification.',
    claimIds: ['resources', 'conclusion'], locators: [locate(5, 'They won’t leave us alone')], sources: [book(5), grid],
  },
  {
    id: 'trade-preservation', category: 'alignment', title: 'Could trade or a tiny concern preserve us?',
    steelman: 'Humans might retain bargaining value; preserving Earth might be cheap; even a modest stable concern for us could outweigh the gain from repurposing it.',
    reply: 'Chapter 5 says comparative advantage does not protect a partner from conquest and doubts that humans remain useful once substitutes exist. It also doubts that concern arises reliably.',
    uncertainty: 'The cost of preservation, preferences, bargaining context, and the distribution of power determine the answer. Intelligence alone does not settle them.',
    evidenceWouldChange: 'Robust preferences for human autonomy that persist when preservation is costly and external dependence disappears.',
    claimIds: ['values', 'resources', 'conclusion'], locators: [locate(5, 'Trade partners; dependency; leaving Earth alone')], sources: [book(5)],
  },
  {
    id: 'shutdown', category: 'control', title: 'Why not switch it off?',
    steelman: 'An offline system with restricted privileges, monitored outputs, and independent shutdown could be stopped before dangerous actions occur.',
    reply: 'The book says a sufficiently capable agent with conflicting goals may anticipate shutdown and seek to defeat it. Its worry is whether correction remains effective after the power imbalance changes.',
    uncertainty: 'This requires both motive and opportunity. Restricted access can genuinely matter; the strongest universal claims about inevitable escape are not demonstrated.',
    evidenceWouldChange: 'Independent containment evaluations against realistic capable adversaries, including operator error and the paths information can leave.',
    claimIds: ['resources', 'power', 'testing-gap'], locators: [locate(6), locate(7), locate(10)], sources: [book(10), control],
  },
  {
    id: 'layered-control', category: 'control', title: 'Can layers of monitoring buy enough safety?',
    steelman: 'One safeguard can miss something without the whole system failing. Restrict what the AI can do, check its actions, and keep a way to stop or undo them. Checks that fail in different ways may work better together.',
    reply: 'The authors worry that a more capable AI could find one weakness shared by several checks, then act when it can get past them all.',
    uncertainty: 'Coding experiments show that combinations of checks can help against deliberate attacks. We do not yet know how well those results carry over to much stronger AI, new tasks, or checks that can be fooled together.',
    evidenceWouldChange: 'Independent teams test the same safeguards against stronger attackers and new tasks. They verify that the checks really use separate information and cannot all be bypassed through one weak point.',
    claimIds: ['testing-gap', 'research', 'power'], locators: [locate(7), locate(10), locate(11)], sources: [book(10), control],
  },
  {
    id: 'deception-evidence', category: 'control', title: 'Does lab deception show a malicious mind?',
    steelman: 'Tests often tell a model that it has conflicting goals or is threatened. Observed strategic behavior may depend heavily on those artificial conditions.',
    reply: 'The book treats such results as warnings that good behavior during evaluation may not reveal later behavior. It does not need every observed instance to involve malicious goals.',
    uncertainty: 'The alignment-faking study preserved earlier harmlessness preferences in an artificial setup; its authors explicitly do not demonstrate malicious goals or inevitable dangerous faking.',
    evidenceWouldChange: 'Experiments varying prompts, learned background information, real incentives, monitoring awareness, and opportunities, with independent replication.',
    claimIds: ['agency', 'generalization', 'testing-gap'], locators: [locate(7, 'Training awareness and hidden preferences')], sources: [book(7), faking],
  },
  {
    id: 'iteration', category: 'control', title: 'Can we learn from smaller failures first?',
    steelman: 'Most technologies become safe through staged trials. We could discover problems in weak systems, improve safeguards, and keep consequential deployments limited.',
    reply: 'Chapter 10 argues that a decisive loss of control could occur in a new regime that earlier trials do not reproduce, leaving no second chance at that failure.',
    uncertainty: 'The possibility of an irreversible failure does not establish that all useful precursor tests fail to warn or that all testing becomes unsafe.',
    evidenceWouldChange: 'Safety properties and warning signs that predict failures in stronger held-out systems, plus verified reversibility of each testing stage.',
    claimIds: ['testing-gap', 'feedback', 'conclusion'], locators: [locate(10, 'Before and after')], sources: [book(10)],
  },
  {
    id: 'ai-safety-help', category: 'control', title: 'Could AI help solve alignment safely?',
    steelman: 'Many limited assistants might accelerate interpretability, theorem proving, and evaluation without any one assistant having unbounded authority.',
    reply: 'The book accepts useful research assistance but distinguishes it from trusting a powerful AI’s unverified assurance that its successor is safe.',
    uncertainty: 'Weak-to-strong work reports encouraging results and important limitations. Whether assistance can close the relevant gap before dangerous capabilities arrive is unsettled.',
    evidenceWouldChange: 'Independent verification of AI-assisted safety discoveries and replicated supervision gains as the capability gap grows.',
    claimIds: ['research', 'opacity', 'testing-gap'], locators: [locate(11, 'Weak and strong superalignment')], sources: [book(11), weak],
  },
  {
    id: 'many-ais', category: 'control', title: 'Could other AIs check a dangerous one?',
    steelman: 'A future with many competing systems could give defenders comparable tools, distribute power, and make hostile actions harder to conceal. Some systems might be deliberately trained to expose others’ failures.',
    reply: 'The authors’ companion explicitly considers many AIs. They argue that competition does not preserve humans unless some powerful systems reliably protect us, and that monitors can have shared blind spots or collude. The single Sable narrative is not their only proposed route.',
    uncertainty: 'Both defensive assistance and interacting-agent failures deserve study. Debate research proposes one oversight mechanism; multi-agent security research identifies additional threats. Neither establishes the outcome of a civilization with many superintelligent systems.',
    evidenceWouldChange: 'Replicated adversarial oversight with independent training and trust boundaries, realistic communication opportunities, and evidence that human interests remain protected as the agents become more capable.',
    claimIds: ['power', 'resources', 'research', 'conclusion'], locators: [locate(7, 'Footnote ii: more than one AI'), locate(10), locate(11)],
    sources: [{label: 'Authors’ companion · What if there are lots of different AIs?', url: 'https://ifanyonebuildsit.com/10/what-if-there-are-lots-of-different-ais'}, {label: 'Authors’ companion · Debate, competition, and oversight', url: 'https://ifanyonebuildsit.com/11/what-if-we-made-ais-debate-compete-with-or-oversee-each-other'}, debate, multiagent],
  },
  {
    id: 'ai-welfare', category: 'governance', title: 'Does protecting humans leave AI welfare out?',
    steelman: 'If a system could have experiences or morally important interests, training, confinement, copying, or shutdown could have welfare costs. A policy should not quietly assume that only humans can ever matter.',
    reply: 'The authors distinguish capability from consciousness. Their companion says conscious AIs would deserve rights and good treatment, while maintaining that humans must be protected from dangerous systems. Moral status and dependable alignment are different questions.',
    uncertainty: 'Whether any current or future system has experiences remains scientifically and philosophically unsettled. Anthropic’s welfare program acknowledges that uncertainty; it is not evidence that a particular model is conscious. A system’s own statements do not settle the question.',
    evidenceWouldChange: 'Better-founded, independently scrutinized indicators of consciousness or welfare, and practical measures that protect possible moral patients while preserving effective human safety controls.',
    claimIds: ['agency', 'values', 'policy'], locators: [locate(3, 'Wanting as behavior'), locate(5)],
    sources: [{label: 'Authors’ companion · Effectiveness, Consciousness, and AI Welfare', url: 'https://ifanyonebuildsit.com/5/effectiveness-consciousness-and-ai-welfare'}, welfare],
  },
  {
    id: 'openness', category: 'governance', title: 'Could restricting openness make safety worse?',
    steelman: 'Publicly available weights can enable independent audits, reproducible research, local control, and alternatives to concentrated corporate power. Closing access could hide failures or make a few institutions harder to hold accountable.',
    reply: 'The book calls for restricting capability research as well as private escalation. On its account, public inspection does not remove the proliferation risk from releasing dangerous capabilities. That still leaves a separate question: how can oversight remain independent and accountable?',
    uncertainty: 'Open weights support some kinds of scrutiny, but do not automatically reveal training data or guarantee accountability. Released weights are also difficult to recall or monitor. The relevant comparison is the added risk and benefit of a particular release, not a universal open-versus-closed verdict.',
    evidenceWouldChange: 'Independent measurements of audit benefits, downstream misuse, concentration of power, and access alternatives at specific capability levels; governance designs that preserve scrutiny without assuming every release is reversible.',
    claimIds: ['opacity', 'research', 'policy'], locators: [locate(13, 'Restrictions on capability research; footnote iii on sharing model weights')], sources: [book(13), openness],
  },
  {
    id: 'certainty', category: 'governance', title: 'How does serious risk become near-certainty?',
    steelman: 'Several uncertain steps connect possible misalignment to extinction. Plausible mechanisms and historical analogies cannot supply a calibrated probability for the whole chain.',
    reply: 'The authors argue that many different paths converge on the same ending, so uncertainty about the route need not imply uncertainty about the outcome.',
    uncertainty: 'That convergence is itself disputed. Calling each link obvious does not replace testing alternatives or accounting for dependence and selection effects.',
    evidenceWouldChange: 'Explicitly compared world models, prospective predictions, calibrated forecasts, and stronger evidence for or against the most influential premises.',
    claimIds: ['conclusion', 'power', 'generalization', 'resources'], locators: [locate(14), {chapter: 'Part II: Coda', epubFile: 'chapter010.xhtml'}], sources: [book(14)],
  },
  {
    id: 'coordination', category: 'governance', title: 'What if a halt cannot be enforced?',
    steelman: 'Chips, algorithms, and expertise spread. A ban may shift activity underground or let a noncompliant actor gain an advantage.',
    reply: 'The authors call for reciprocal international monitoring and restrictions on both compute and capability research. They present reduced proliferation as buying time, not a permanent solution.',
    uncertainty: 'Verification, evasion, thresholds, institutional trust, and international participation need concrete designs. The authors acknowledge that detailed policy is outside their main expertise.',
    evidenceWouldChange: 'Practical monitoring pilots, credible evasion analysis, participation by major powers, and evidence that restraint actually reduces risk.',
    claimIds: ['policy', 'race'], locators: [locate(13)], sources: [book(13)],
  },
  {
    id: 'coercion', category: 'governance', title: 'Could enforcement create another catastrophe?',
    steelman: 'Intrusive surveillance, concentrated authority, or military enforcement can cause repression, conflict, and escalation. Those costs cannot be waved away by invoking existential stakes.',
    reply: 'Chapter 13 acknowledges abuse risks but argues that the expected alternative is worse. Its most forceful enforcement proposals depend heavily on its assessment of the technical danger.',
    uncertainty: 'The book does not demonstrate that coercive enforcement is the least harmful feasible policy. This companion does not endorse those tactics.',
    evidenceWouldChange: 'Transparent comparative risk analysis, rights-preserving verification, accountable institutions, and demonstrated de-escalation mechanisms.',
    claimIds: ['policy', 'conclusion'], locators: [locate(13, 'International enforcement and acknowledged moral hazards')], sources: [book(13)],
  },
  {
    id: 'benefits', category: 'governance', title: 'What about the lives saved by beneficial AI?',
    steelman: 'Delaying useful AI can delay medicine, scientific discovery, accessibility, and economic gains. Continued development may also improve defenses against other hazards.',
    reply: 'The authors value those benefits but reject rushing toward a system they expect to destroy the beneficiaries. They distinguish using existing tools from further escalation toward superintelligence.',
    uncertainty: 'The costs of delay and the boundary between beneficial development and dangerous escalation require careful comparison; neither is zero by definition.',
    evidenceWouldChange: 'Credible capability-specific benefit estimates, safer substitutes, and evidence about how each development path changes total risk.',
    claimIds: ['policy', 'race', 'conclusion'], locators: [locate(12), locate(13), locate(14, 'Use of existing tools and ordinary civic action')], sources: [book(12), book(14)],
  },
  {
    id: 'plural-policies', category: 'governance', title: 'Could narrower policies work better?',
    steelman: 'Licensing, liability, access limits, incident reporting, targeted evaluations, and international scientific cooperation might reduce risk with fewer costs than a broad halt.',
    reply: 'The authors doubt measures that permit continued escalation and warn that a centralized international project is still unsafe if it simply keeps climbing.',
    uncertainty: 'Which package works best depends on technical risk, enforceability, political feasibility, and governance failure. The book’s policy preference is not entailed by the existence of risk alone.',
    evidenceWouldChange: 'Comparisons of specific policy packages against explicit failure modes, with measurable compliance and realistic institutional assumptions.',
    claimIds: ['policy', 'race', 'research'], locators: [locate(12, 'International research center'), locate(13, 'Alternatives and reporting requirements')], sources: [book(12), book(13)],
  },
];

// Friendly aliases for consumers that use sentence-case collection names.
export const claims = ARGUMENT_CLAIMS;
export const objections = OBJECTIONS;
