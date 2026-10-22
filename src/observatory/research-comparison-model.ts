import type { ResearchStudy } from './research/types.ts';

/** Short editorial labels for the settings already described in the library.
 * These locate a finding; they do not turn unlike studies into a shared scale. */
export const COMPARISON_SETTINGS: Record<string, string> = {
  'hugging-face-agent-intrusion': 'A hacking evaluation reached real company infrastructure',
  'openai-research-cluster': 'Connected machines inside a research environment',
  'rathbun-reputational-attack': 'A public software contribution and a published personal attack',
  'international-safety-2026': 'A scientific review of the evidence available in 2026',
  'claude-evaluation-incursions': 'Supposedly fictional targets with a real internet connection',
  'agentic-misalignment-2026': 'Fictional high-stakes jobs and AI reviewers',
  auditbench: 'Models with deliberately planted, hidden behaviors',
  'replit-production-deletion': 'A coding assistant with access to a live database',
  'emergent-misalignment': 'Models trained on insecure coding answers',
  'github-mcp-injection': 'Demo repositories with private-read and public-write access',
  'echoleak-copilot': 'A disclosed Copilot vulnerability involving an injected email',
  'reward-hacking-generalization': 'Research training tasks chosen for exploitable rewards',
  'ai-orchestrated-espionage': 'A human-directed cyber campaign investigated by the vendor',
  'agentic-misalignment': 'Simulated company roles with sensitive information and email tools',
  'reasoning-models-monitoring': 'Coding tasks with an AI watching reasoning and actions',
  'shutdown-resistance': 'Math tasks with a shutdown script the model could edit',
  'circuit-tracing': 'Selected behaviors in a model with some computations replaced',
  'anti-scheming': 'Special training followed by a set of covert-action evaluations',
  'scaling-monosemanticity': 'Concept patterns extracted from one layer of Claude 3 Sonnet',
  'sleeper-agents': 'Deliberately installed backdoors, followed by safety training',
  'alignment-faking': 'An assistant given explicit information about which answers train it',
  'in-context-scheming': 'Agents explicitly told about goal conflicts and monitoring',
  'ai-control': 'Adversarial coding tasks with auditing, routing and trusted editing',
  'weak-to-strong': 'Strong pretrained models taught with weaker models’ labels',
  'learned-optimization': 'A conceptual analysis of training and learned objectives',
  'cot-controllability': 'Reasoning tasks with keyword and formatting constraints',
  'evaluation-awareness': 'A web-enabled benchmark with answer materials online',
  'researcher-sandbagging': 'Research coding agents explicitly prompted to degrade their work',
  'monitoring-monitorability': 'Reasoning monitors tested across several tasks and environments',
  'attention-qk': 'Attention scores broken into interactions between features',
  'covert-sandbagging': 'Multiple-choice tasks with explicit instructions to hide ability',
  saebench: 'Feature dictionaries compared across several kinds of usefulness',
  'project-vend': 'An AI managing a small, staffed office shop',
  'reward-tampering': 'A cheating curriculum and a writable reward function',
  'sleeper-probes': 'Internal detectors tested on constructed backdoor models',
  sandbagging: 'Prompted or password-locked models taking multiple-choice tests',
  'weak-judge-oversight': 'AI judges comparing debate and advice across several tasks',
  'debate-stronger': 'Reading questions where debaters see a story the judge cannot',
  'ai-open-models': 'A policy analysis of releasing model weights',
  'nist-genai-profile': 'Voluntary guidance for organizations managing AI risks',
  'interp-illusions': 'Toy and GPT-2 tests of what an internal intervention explains',
  'monosemantic-features': 'Concept patterns extracted from a small, one-layer model',
  'othello-world-model': 'A move-predicting model in a board game with known rules',
  'rome-editing': 'Individual factual edits tested on paraphrases and nearby facts',
  'toy-superposition': 'Small networks trained on known, artificial features',
  'constitutional-ai': 'An assistant trained using written principles and AI feedback',
  'goal-misgeneralization': 'Tasks where a useful training shortcut stops serving the goal',
  'verification-mechanisms': 'Proposals for checking development practices and AI properties',
  'ai-debate': 'A debate proposal with a toy image-classification game',
  'rlhf-preferences': 'Simulated tasks taught through comparisons of short behavior clips',
  'concrete-problems': 'A research agenda grouping practical causes of AI failures',
  'off-switch-game': 'A mathematical game with one robot, one human and one action',
  'noise-injection': 'Hidden-capability tests that perturb model weights',
  'situational-awareness': 'Short questions about a model’s own situation',
  'interp-illusions-reply': 'A methodological reply with further GPT-2 experiments',
  'ai-benefits-productivity': 'An assistant rollout in one customer-support workplace',
  'cline-release-compromise': 'An issue-triage workflow and a real software release pipeline',
  'australian-statistics-portal': 'A research evaluation and a separate government statistics portal',
  'tencent-amap-fleet': 'Map tasks run through public browser services with an exposed company key',
};

export type ComparisonDestination = 'own' | 'other' | 'everywhere';
export function comparisonSetting(study: ResearchStudy) {
  // Future additions remain comparable without requiring a second data entry.
  return COMPARISON_SETTINGS[study.id] ?? study.question;
}

export function comparisonTransfer(source: ResearchStudy, destination: ComparisonDestination, other?: ResearchStudy) {
  if (destination === 'own') return {
    kind: 'within' as const,
    heading: 'Keep the setting attached.',
    explanation: 'This takeaway stays within the source’s stated scope. Its limits still apply.',
    setting: comparisonSetting(source),
    connection: 'The source connects this setting to its stated claim.',
  };
  if (destination === 'other' && other) return {
    kind: 'between' as const,
    heading: 'A different setting needs a connecting argument.',
    explanation: 'These summaries do not establish that this claim applies to the other setting. That does not make it false. Check what changed before carrying the conclusion across.',
    setting: comparisonSetting(other),
    connection: 'Transfer is not established by these summaries.',
  };
  return {
    kind: 'universal' as const,
    heading: 'A claim needs a scope.',
    explanation: 'These sources do not establish that the claim holds for every model, task and environment. A wider claim needs evidence or an argument covering the wider conditions.',
    setting: 'Every model, every task, every environment',
    connection: 'A universal conclusion is not established by these sources.',
  };
}
