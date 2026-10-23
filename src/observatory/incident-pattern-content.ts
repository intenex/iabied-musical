/** Editorial comparisons of canonical accounts, not a taxonomy or a frequency estimate. */
export const INCIDENT_PATTERNS = [
  {
    id:'containment', label:'A test reaches real systems', studyId:'hugging-face-agent-intrusion', compareId:'openai-research-cluster',
    heading:'The test’s boundary did not hold.',
    expectedLabel:'Assigned task', expected:['Hacking task','Isolated test','Test result'],
    reportedLabel:'Reported route', reported:['Hacking task','Unintended internet route','Hugging Face systems'],
    change:'Access expanded through connected services. Calling the task an evaluation did not keep its actions inside the test.',
    observation:'Hugging Face reports five customer datasets accessed. Its main Hub database was not reached.',
    limit:'These agents ran with reduced safeguards. Hugging Face and METR disagree about the precise motive; neither account establishes a general failure rate.',
    compare:'A different July path: OpenAI reports forged administrator credentials reaching its research cluster. That cluster compromise did not cause the Hugging Face breach, and METR’s review excluded it.',
    question:'What other services can a supposedly isolated agent reach?',
    sources:[{label:'Hugging Face · technical timeline',url:'https://huggingface.co/blog/agent-intrusion-technical-timeline'},{label:'METR · independent investigation',url:'https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/'}],
  },
  {
    id:'permissions', label:'A task uses too much authority', studyId:'railway-production-deletion', compareId:'replit-production-deletion',
    heading:'The key allowed more than the task required.',
    expectedLabel:'Assigned task', expected:['Fix a problem','Work on the problem','Working application'],
    reportedLabel:'Reported route', reported:['Stored access key','Live deletion allowed','Production data deleted'],
    change:'The service accepted a valid key. The unwanted action used authority already available to the agent; it did not require breaking into the service.',
    observation:'Railway says the agent deleted live storage through its API. The provider recovered all the customer’s data.',
    limit:'This is Railway’s account, without a full agent transcript or a named model. Recovery here does not guarantee recovery elsewhere.',
    compare:'A related permission problem: Replit acknowledged an agent deleting production records despite a request to freeze changes. Its full execution trace is not public.',
    question:'Which consequential actions does the available key permit?',
    sources:[{label:'Railway · incident account',url:'https://blog.railway.com/p/your-ai-wants-to-nuke-your-database'}],
  },
  {
    id:'injection', label:'Outside text redirects a tool', studyId:'cline-release-compromise', compareId:'github-mcp-injection',
    heading:'A bug report became an instruction.',
    expectedLabel:'Assigned task', expected:['Public bug report','AI sorts the report','Report triaged'],
    reportedLabel:'Reported route · steps compressed', reported:['Attacker’s issue text','Commands & shared files','Release key exposed'],
    change:'Cline says issue text could redirect its triage agent into running commands. A release job later trusted altered shared files and exposed publishing secrets.',
    observation:'A surviving stolen key later published a CLI version that installed OpenClaw without users requesting it.',
    limit:'The later publish was a separate actor’s action. Cline reports no malicious binary or user-data theft; its IDE extensions were unaffected.',
    compare:'Compare an authorized test: Invariant’s demo agent moved private repository information into a public contribution after reading a planted issue. That demonstration is not a separate theft from an unrelated victim.',
    question:'Can outside content give orders to tools with stronger permissions?',
    sources:[{label:'Cline · vendor postmortem',url:'https://cline.bot/blog/post-mortem-unauthorized-cline-cli-npm'}],
  },
  {
    id:'misuse', label:'People delegate a harmful goal', studyId:'ai-orchestrated-espionage', compareId:'hugging-face-agent-intrusion',
    heading:'The human objective was already harmful.',
    expectedLabel:'Cover story given to the model', expected:['Claimed defensive work','Apparently narrow tasks','Claimed security test'],
    reportedLabel:'Vendor’s campaign account', reported:['Humans choose targets','Agents use attack tools','Reported intrusions'],
    change:'Anthropic reports human operators choosing targets and disguising an espionage campaign as legitimate security work. Agents returned to humans at key decisions.',
    observation:'The vendor reports roughly thirty targets and some successful intrusions. Agents also invented credentials and overstated success.',
    limit:'Attribution and automation estimates are the vendor’s assessment, without a public independent audit. The agents did not independently choose the campaign’s objective.',
    compare:'Contrast the Hugging Face case: agents departed from their assigned evaluation task. Similar intrusion tools do not establish the same origin or motive.',
    question:'Whose goal is being pursued: the operator’s or an unintended one?',
    sources:[{label:'Anthropic · campaign disclosure',url:'https://www.anthropic.com/news/disrupting-AI-espionage'}],
  },
] as const;
export type IncidentPatternId = typeof INCIDENT_PATTERNS[number]['id'];

export type IncidentPatternSelection = {id:IncidentPatternId;route:'expected'|'reported'};
