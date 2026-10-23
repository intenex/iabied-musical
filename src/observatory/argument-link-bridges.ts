/** Editorial explanations of the existing map. These are conditions to examine, not proofs. */
export type ArgumentLinkBridge = {
  supplies: string;
  needs: string;
  question: string;
  aside: string;
};

export const ARGUMENT_LINK_BRIDGES: Record<string, ArgumentLinkBridge> = {
  'beyond-human:feedback': {
    supplies: 'Room for machines to improve beyond us',
    needs: 'Could better AI speed up further AI research after accounting for compute, experiments and verification?',
    question: 'What if experiments, compute or verification remain the slow part, even with better reasoning?',
    aside: 'Without this premise, this route to a continuing improvement loop needs another account of how capability keeps growing.',
  },
  'beyond-human:agency': {
    supplies: 'The possibility of more capable problem solving',
    needs: 'When would greater problem-solving ability lead to persistent goal pursuit beyond a bounded task?',
    question: 'What if a very capable system reliably works only on the bounded task it is given?',
    aside: 'Without this premise, the book needs another basis for expecting goal pursuit with beyond-human reach. Ordinary goal-directed behavior could still exist.',
  },
  'opacity:generalization': {
    supplies: 'Uncertainty about the rule learned inside',
    needs: 'Could different learned rules fit training equally well and then behave differently in a new setting?',
    question: 'What if tests and explanations distinguish the competing rules before deployment?',
    aside: 'Without this support, hidden internal rules are a weaker reason to expect surprise. A visible rule could still fail in a new setting.',
  },
  'agency:generalization': {
    supplies: 'A system that steers toward an outcome',
    needs: 'Could a learned goal produce capable behavior while departing from what people intended in a new setting?',
    question: 'What if its goal remains the intended one when its surroundings change?',
    aside: 'Without goal pursuit, this particular story about a learned goal going wrong needs reassessment. Other kinds of generalization failure remain possible.',
  },
  'agency:values': {
    supplies: 'A distinction between having a goal and merely answering',
    needs: 'Can a system pursue a goal that differs from the values it can accurately describe?',
    question: 'What if its design keeps goal pursuit reliably tied to the values it can describe?',
    aside: 'Without goal pursuit, a conflict between its own objective and its understanding of our values needs a different account.',
  },
  'generalization:values': {
    supplies: 'An example of training success hiding a different goal',
    needs: 'How far does this example support a distinction between describing human values and pursuing them?',
    question: 'What if the demonstrated failure is limited to particular tasks, and value training generalizes reliably?',
    aside: 'Without this example, the book loses one route from good training behavior to concern about later goals. The distinction between knowing and wanting still needs examination.',
  },
  'agency:resources': {
    supplies: 'An objective that can guide action over time',
    needs: 'When would more resources or less interference help an agent reach its goal?',
    question: 'What if the goal is bounded, already satisfied, or includes accepting human correction?',
    aside: 'Without continuing goal pursuit, the argument for seeking resources to serve that goal needs another basis.',
  },
  'values:resources': {
    supplies: 'The possibility of a goal unlike ours',
    needs: 'When would a different goal make resources useful, and when would pursuing them conflict with people?',
    question: 'What if a different goal still includes deference, cooperation or firm protection for people?',
    aside: 'Without this distinction, the book needs another account of why an agent’s goals could differ from ours. Useful resources alone still do not explain why people would become obstacles.',
  },
  'beyond-human:power': {
    supplies: 'A possible advantage in planning and reasoning',
    needs: 'Could better reasoning become a reliable advantage in the world despite practical obstacles and defenders?',
    question: 'What if superior plans cannot overcome access limits, physical experiments or coordinated defense?',
    aside: 'Without this capability advantage, this route to decisive power needs another explanation. Digital systems can still have consequential access.',
  },
  'agency:power': {
    supplies: 'A system that can act toward an outcome',
    needs: 'What access and tools would let goal pursuit become consequential action in the world?',
    question: 'What if it can plan well but has no effective tools, permissions or route around its limits?',
    aside: 'Without goal-directed action, the story of a system using its own plans to gain power needs reassessment. Harm through human use is a separate question.',
  },
  'opacity:testing-gap': {
    supplies: 'A reason tests may miss an internal failure',
    needs: 'Could a failure missed in testing appear only after effective correction is lost?',
    question: 'What if monitoring and staged deployment catch problems while correction is still effective?',
    aside: 'Without this uncertainty about internal rules, one reason to distrust earlier tests is weaker. Loss of correction could still have other causes.',
  },
  'power:testing-gap': {
    supplies: 'A possible ability to defeat human intervention',
    needs: 'Could a system gain power over correction before a test or intervention stops dangerous behavior?',
    question: 'What if capability limits keep the system correctable throughout deployment?',
    aside: 'Without power to defeat correction, the book needs another reason that a later failure would be irreversible.',
  },
  'opacity:research': {
    supplies: 'An unresolved gap in understanding internal behavior',
    needs: 'What evidence would show that a safety method works despite incomplete understanding of the system?',
    question: 'What if partial explanations reliably predict failures and enable successful corrections?',
    aside: 'Without this gap, the concern about relying on incomplete internal understanding loses this support. Any proposed method would still need validation.',
  },
  'testing-gap:research': {
    supplies: 'A demanding condition: safety before correction is lost',
    needs: 'How could methods be tested under conditions where correction may become difficult?',
    question: 'What if supervision and control keep working as tested systems become more capable?',
    aside: 'Without this severe testing gap, this route to the book’s concern about relying on incremental tests needs reassessment. Promising methods still need validation.',
  },
  'testing-gap:race': {
    supplies: 'A potentially costly step whose safety is uncertain',
    needs: 'When would competition reward an uncertain step despite risks shared by others?',
    question: 'What if liability, trust or reciprocal commitments reward waiting and safer development?',
    aside: 'Without the feared testing gap, competition may still create pressure, but this particular account of the shared danger needs reassessment.',
  },
  'testing-gap:policy': {
    supplies: 'A reason to consider limits before loss of control',
    needs: 'Would coordinated restraint reduce overall harm better than feasible alternatives?',
    question: 'What if the proposed limits are unenforceable, abusive or more harmful than another response?',
    aside: 'Without this severe gap, the urgency of this route to restraint needs another justification. The policy still needs its own benefits-and-costs comparison.',
  },
  'race:policy': {
    supplies: 'A reason one actor’s restraint may not be enough',
    needs: 'Could workable coordination reduce dangerous development while accounting for enforcement and abuse risks?',
    question: 'What if coordination shifts power or conflict without reducing dangerous development?',
    aside: 'Without this competitive pressure, the case for a collective rather than unilateral response loses one support. It does not settle which policy is best.',
  },
  'generalization:conclusion': {
    supplies: 'A demonstrated way a learned goal can go wrong',
    needs: 'How would limited goal failures support near-certainty about future superintelligence, rather than only a possibility of failure?',
    question: 'What if the failure can be detected or reliably prevented as capability grows?',
    aside: 'Without this support, the leap from observed goal failures to the title’s near-certainty needs another basis. The other links cannot supply a probability on their own.',
  },
  'values:conclusion': {
    supplies: 'A distinction between understanding us and caring about us',
    needs: 'What grounds are there to expect goals that endanger people rather than reliable concern for them?',
    question: 'What if training reliably produces goals that protect people under unfamiliar opportunities?',
    aside: 'Without this support, the book needs another reason to expect dangerous goals. Knowing that goals could differ does not establish how often they will.',
  },
  'resources:conclusion': {
    supplies: 'A conditional reason different goals could put people in the way',
    needs: 'Could conflict over resources become severe enough to destroy humanity despite protective limits or alternatives?',
    question: 'What if correction, cooperation or preserving people remains compatible with the system’s goals?',
    aside: 'Without this support, having an unwanted goal does not by itself explain why humanity would be destroyed.',
  },
  'power:conclusion': {
    supplies: 'A possible route from digital plans to material advantage',
    needs: 'Could an advantage in the world become decisive against people and their defenses?',
    question: 'What if access limits, bottlenecks or defenders prevent decisive power?',
    aside: 'Without this support, dangerous intentions do not by themselves establish the ability to end humanity.',
  },
  'testing-gap:conclusion': {
    supplies: 'A reason a late failure might escape correction',
    needs: 'Why expect warning, containment and recovery to fail before irreversible harm?',
    question: 'What if staged deployment preserves effective correction before irreversible damage?',
    aside: 'Without this support, the book needs another reason that people could not detect, contain or recover from a dangerous failure.',
  },
  'research:conclusion': {
    supplies: 'A challenge to treating promising methods as sufficient safety',
    needs: 'What grounds are there to expect protective methods to remain insufficient when dangerous capability arrives?',
    question: 'What if independently tested alignment and control methods succeed in time?',
    aside: 'Without this support, the book needs another reason to expect available safeguards to fail. A method’s promise or incompleteness alone settles neither outcome.',
  },
  'race:conclusion': {
    supplies: 'A reason institutions may keep moving despite uncertainty',
    needs: 'Why expect competition to defeat collective restraint and safer choices before irreversible harm?',
    question: 'What if institutions coordinate and enforce limits before losing control?',
    aside: 'Without this support, the book needs another account of why collective action fails. Competition alone does not establish the title’s outcome.',
  },
};
