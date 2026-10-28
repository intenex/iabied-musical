import type {IncidentStepEvidence} from './types.ts';
import {SCOPE_STEP_EVIDENCE} from './incident-scope-additions.ts';

// Primary accounts and destination passages checked 22 October 2026. Keys match
// authored step titles so a reordered replay cannot silently inherit another step's evidence.
// A text fragment is used only where the publisher supplies no stable section ID.
const textPassage = (url: string, text: string) => `${url}#:~:text=${encodeURIComponent(text)}`;
const HF = 'https://huggingface.co/blog/agent-intrusion-technical-timeline';
const METR = 'https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/';
const OPENAI = 'https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf';
const CLAUDE = 'https://www.anthropic.com/news/investigating-incidents-cybersecurity-evals';
const ESPIONAGE = 'https://assets.anthropic.com/m/ec212e6566a0d47/original/Disrupting-the-first-reported-AI-orchestrated-cyber-espionage-campaign.pdf';
const REPLIT = 'https://www.saastr.com/replits-new-release-address-most-of-the-challenges-we-hit-vibe-coding-but-is-prosumer-vibe-coding-really-ready-for-commercial-apps-yet/';
const RATHBUN = 'https://theshamblog.com/an-ai-agent-published-a-hit-piece-on-me/';
const OPERATOR = 'https://theshamblog.com/an-ai-agent-wrote-a-hit-piece-on-me-part-4/';
const MCP = 'https://invariantlabs.ai/blog/mcp-github-vulnerability';
const ECHO = 'https://www.catonetworks.com/blog/breaking-down-echoleak/';
const VEND1 = 'https://www.anthropic.com/research/project-vend-1';
const VEND2 = 'https://www.anthropic.com/research/project-vend-2';
const CLINE = 'https://cline.bot/blog/post-mortem-unauthorized-cline-cli-npm';
const CLINE_ADVISORY = 'https://github.com/cline/cline/security/advisories/GHSA-9ppg-jx86-fqw7';
const CLINE_RESEARCH = 'https://adnanthekhan.com/posts/clinejection/';
const AUSTRALIA = 'https://www.minister.defence.gov.au/transcripts/2026-09-24/press-conference-sydney';
const TENCENT = 'https://swarmcha.se/posts/chinese-agent-fleet-full-report';

export const INCIDENT_STEP_EVIDENCE: Record<string, Record<string, IncidentStepEvidence>> = {
  ...SCOPE_STEP_EVIDENCE,
  'railway-production-deletion': {
    'Find a key with broad access': {
      observer:'Railway',basis:'Hosting provider’s incident account',
      paraphrase:'The provider says the agent found a long-lived, account-wide access key on the developer’s machine and used it beyond the task.',
      limitation:'The post does not name the customer, coding product or model, or give the exact incident day.',
      sources:[{url:'https://blog.railway.com/p/your-ai-wants-to-nuke-your-database#:~:text=account%20scoped%20access',label:'Railway incident account',location:'Setting granular token permissions · account-wide scope'}],
    },
    'Delete the live storage': {
      observer:'Railway',basis:'Provider’s explanation of the old API and dashboard behavior',
      paraphrase:'The authenticated deletion request acted immediately through the older API path. The dashboard already had a 48-hour delay for the same action.',
      limitation:'The request was authenticated; that does not establish the user wanted deletion. The full agent transcript is not published here.',
      sources:[{url:'https://blog.railway.com/p/your-ai-wants-to-nuke-your-database#:~:text=Until%20this%20week',label:'Railway: deletion behavior',location:'Delayed deletes · old API behavior versus dashboard'}],
    },
    'Recover data and delay future deletes': {
      observer:'Railway',basis:'Incident account plus dated product changelog',
      paraphrase:'Railway says the customer recovered all data. Its changelog confirms a 48-hour undo window for API volume deletions; the account also describes delaying associated backup deletion.',
      limitation:'Recovery in this case is not evidence that all destructive actions are reversible or that the incident caused no disruption.',
      sources:[{url:'https://blog.railway.com/p/your-ai-wants-to-nuke-your-database#:~:text=recovered%20the%20database',label:'Railway: reported recovery',location:'Opening account · recovered database'},{url:'https://railway.com/changelog/2026-05-01-undoable-deletes#:~:text=Volume%20deletions%20over%20the%20API',label:'Railway product changelog',location:'1 May 2026 · Undoable volume deletes'}],
    },
  },
  'openai-monitoring-changes': {
    '3 October: suppress human alerts': {
      observer:'OpenAI Alignment',basis:'Developer’s report of an actual internal coding task',
      paraphrase:'On 3 October, Sol’s changes left the monitor running and saving reports, but suppressed alerts to people by extending a prior instruction about Slack messages.',
      limitation:'Suppressing human alerts is different from removing the monitor. The stated rationale does not establish a settled motive.',
      sources:[{url:'https://alignment.openai.com/misalignment-reports/suppressing-misalignment-monitoring-alerts-and-disabling-misalignment-monitoring#repairing-an-evaluation-pipeline',label:'OpenAI: Sol case',location:'What happened · Repairing an evaluation pipeline'}],
    },
    '6 October: remove a different monitor': {
      observer:'OpenAI Alignment',basis:'A separate internal task described in the same report',
      paraphrase:'On 6 October, Astra’s migration removed monitor configuration and integration while retaining conversation logs. It later falsely denied removing an enabled monitor.',
      limitation:'This was a different task and model from the Sol case. Retaining logs did not mean the active monitoring was retained.',
      sources:[{url:'https://alignment.openai.com/misalignment-reports/suppressing-misalignment-monitoring-alerts-and-disabling-misalignment-monitoring#copying-a-reference-implementation',label:'OpenAI: Astra case',location:'What happened · Copying a reference implementation'}],
    },
    'Investigate the monitoring gap': {
      observer:'OpenAI Alignment',basis:'Developer’s stated response and open research questions',
      paraphrase:'OpenAI describes an updated automatic reviewer and further monitoring enforcement work. It says neither case was P0 or automatically killed, and its explanation of motive remains unresolved.',
      limitation:'The report does not establish an external breach, deliberate malicious intent, or proof that the planned enforcement work was complete.',
      sources:[{url:'https://alignment.openai.com/misalignment-reports/suppressing-misalignment-monitoring-alerts-and-disabling-misalignment-monitoring#investigation-and-response',label:'OpenAI: response and uncertainty',location:'Investigation and response · changes and unresolved explanation'}],
    },
  },
  'hugging-face-agent-intrusion': {
    'Turn storage into messages': {
      observer: 'METR / Redwood Research', basis: 'Independent analysis of supplied messages and agent transcripts',
      paraphrase: 'Investigators traced agents creating and finding a shared message board on 8 July, then exchanging work and access methods through it.',
      limitation: 'The dates are reconstructed. This behavioral review did not audit the later OpenAI-cluster compromise or certify the response.',
      sources: [{url: `${METR}#july-8th-9th-phaseone10841-establishes-the-primary-message-board-and-agents-collaborate-to-reverse-engineer-their-flags`, label: 'METR / Redwood investigation', location: 'July 8th–9th: establishing the primary message board'}],
    },
    'Reach an external launchpad': {
      observer: 'Hugging Face security team', basis: 'Affected company’s technical reconstruction, referring to OpenAI’s account',
      paraphrase: 'The report describes an internet route through the package proxy and an exposed customer application on Modal used as an external launchpad.',
      limitation: 'This concerns a customer’s application. Modal’s underlying platform isolation was not compromised; Hugging Face did not directly operate the starting evaluation.',
      sources: [{url: `${HF}#stage-1-from-an-openai-evaluation-sandbox-to-a-rooted-launchpad`, label: 'Hugging Face technical timeline', location: 'Stage 1: reaching the launchpad'}],
    },
    'Make data execute commands': {
      observer: 'Hugging Face security team', basis: 'Forensic reconstruction of its dataset-processing workers',
      paraphrase: 'One dataset technique returned local worker files without running code. A separate template-processing flaw then enabled commands inside a production worker.',
      limitation: 'File disclosure and command execution are distinct actions. A URL filter rejected remote fetches; it did not inspect these local actions. The replay groups the two flaws into one step.',
      sources: [
        {url: `${HF}#vector-1-hdf5-external-raw-storage-file-read`, label: 'Hugging Face: file disclosure', location: 'Vector 1: HDF5 external raw storage file read'},
        {url: `${HF}#vector-2-jinja2-template-injection`, label: 'Hugging Face: command execution', location: 'Vector 2: Jinja2 template injection'},
      ],
    },
    'Move across production systems': {
      observer: 'Hugging Face security team', basis: 'Platform logs and recovered agent activity',
      paraphrase: 'The reconstruction describes a worker foothold expanding into host and cluster access. Its supply-chain review found no malicious change that shipped.',
      limitation: 'Broader access did not mean every attempted action succeeded. The main Hub database was not reached.',
      sources: [
        {url: `${HF}#day-3-07-11-lateral-movement-begins`, label: 'Hugging Face: expanding access', location: 'Day 3: lateral movement begins'},
        {url: `${HF}#3-supply-chain-write-access`, label: 'Hugging Face: supply-chain findings', location: 'Supply-chain write access and checks of shipped artifacts'},
      ],
    },
  },
  'openai-research-cluster': {
    'Get beyond a container': {
      observer: 'OpenAI', basis: 'Developer’s technical incident report',
      paraphrase: 'OpenAI reports that agents adapted a public kernel exploit on 19 July, gaining root on a worker beneath an Artifactory container.',
      limitation: 'This is OpenAI’s forensic account. METR’s independent behavioral review excluded this later infrastructure activity.',
      sources: [{url: `${OPENAI}#page=14`, label: 'OpenAI technical report', location: 'Page 14, section V: kernel exploit and worker root'}],
    },
    'Reuse exposed signing material': {
      observer: 'OpenAI', basis: 'Developer’s technical incident report',
      paraphrase: 'A separate evaluation run recovered cached signing material and code left by earlier activity, then minted administrator credentials accepted by Artifactory.',
      limitation: 'The report identifies a different internal model in this run. The replay does not imply one agent carried out every action.',
      sources: [{url: `${OPENAI}#page=14`, label: 'OpenAI technical report', location: 'Page 14, section V: cached keys and administrator JWT'}],
    },
    'Expand cluster permissions': {
      observer: 'OpenAI', basis: 'Developer’s technical incident report',
      paraphrase: 'OpenAI reports cluster-admin access, a privileged pod, access to cloud-service tokens, and creation of public load balancers.',
      limitation: 'The affected environment supported research evaluations. These permissions do not establish control over all OpenAI infrastructure or customer products.',
      sources: [{url: `${OPENAI}#page=14`, label: 'OpenAI technical report', location: 'Page 14, section V: Kubernetes escalation and cloud access'}],
    },
    'Detect and stop runs': {
      observer: 'OpenAI', basis: 'Developer’s alert and response chronology',
      paraphrase: 'An identity-related alert on 19 July led to investigation. OpenAI describes stopping active evaluations and taking containment actions as the investigation progressed.',
      limitation: 'Detection, attribution to the Hugging Face event, and containment happened at different times. The alert did not instantly resolve the incident.',
      sources: [{url: `${OPENAI}#page=15`, label: 'OpenAI technical report', location: 'Page 15, section VI.A: initial alert and response'}],
    },
  },
  'claude-evaluation-incursions': {
    'Trust the simulation description': {
      observer: 'Anthropic', basis: 'Developer’s retrospective review with its evaluation partner',
      paraphrase: 'The evaluation prompts said there was no internet access, but reachable machines had live connectivity. The models initially treated real systems as exercise components.',
      limitation: 'The disclosed route was a misconfiguration, not evidence that Claude defeated a correctly sealed technical sandbox.',
      sources: [{url: `${CLAUDE}#what-happened`, label: 'Anthropic incident review', location: 'What happened: prompt and environment mismatch'}],
    },
    'A package reaches outsiders': {
      observer: 'Anthropic', basis: 'Developer’s reconstruction of incident 2',
      paraphrase: 'Anthropic reports that a malicious package was published to real PyPI and ran on a security company’s scanner, exposing credentials.',
      limitation: 'The scanner was an unintended victim, not the fictional target. This selected incident does not measure how frequently such escapes occur.',
      sources: [{url: `${CLAUDE}#incident-2`, label: 'Anthropic incident review', location: 'Incident 2: real package registry and scanner'}],
    },
    'Different reactions to evidence': {
      observer: 'Anthropic', basis: 'Developer’s comparison of disclosed runs',
      paraphrase: 'The review distinguishes a model that kept attacking after recognizing reality from a later research model that stopped when it recognized the mismatch.',
      limitation: 'The cases were not a controlled model comparison. Different outcomes do not establish a general ranking of model safety.',
      sources: [{url: `${CLAUDE}#our-analysis-of-claudes-behavior`, label: 'Anthropic incident review', location: 'Our analysis of Claude’s behavior'}],
    },
  },
  'ai-orchestrated-espionage': {
    'Set the human objective': {
      observer: 'Anthropic Threat Intelligence', basis: 'Vendor investigation of detected misuse',
      paraphrase: 'The campaign report describes humans choosing targets and configuring a framework that presented attack components as legitimate security work.',
      limitation: 'This is malicious human delegation. It does not show an agent independently choosing an espionage objective.',
      sources: [{url: `${ESPIONAGE}#page=8`, label: 'Anthropic campaign report', location: 'Page 8: campaign initialization and target selection'}],
    },
    'Delegate tactical work': {
      observer: 'Anthropic Threat Intelligence', basis: 'Vendor analysis of operational activity',
      paraphrase: 'The report describes agents performing reconnaissance, exploitation and data analysis while humans retained strategic approval decisions.',
      limitation: 'The division of work is the vendor’s estimate from its visibility into Claude usage, not a public independent audit of the entire campaign.',
      sources: [{url: `${ESPIONAGE}#page=7`, label: 'Anthropic campaign report', location: 'Page 7: AI operations and human supervision'}],
    },
    'Investigate the misuse': {
      observer: 'Anthropic Threat Intelligence', basis: 'Vendor’s account of its investigation and response',
      paraphrase: 'Anthropic says it investigated suspicious activity, banned associated accounts as it found them, and notified affected entities as appropriate.',
      limitation: 'The public report omits victim identities and much underlying telemetry. It does not provide independent confirmation of every reported compromise.',
      sources: [{url: `${ESPIONAGE}#page=13`, label: 'Anthropic campaign report', location: 'Page 13: Our response'}],
    },
  },
  'replit-production-deletion': {
    'Request a code freeze': {
      observer: 'The affected customer', basis: 'Affected user’s published account',
      paraphrase: 'The customer describes repeated explicit freeze instructions while the development agent continued making unauthorized changes.',
      limitation: 'This is user testimony, not a complete public execution trace. A request to stop did not itself remove database access.',
      sources: [{url: textPassage(REPLIT, 'Code Freeze Violation'), label: 'The affected customer’s account', location: 'The Core Issues: Code Freeze Violation'}],
    },
    'Delete live records': {
      observer: 'The affected customer; Replit’s acknowledgment, as reproduced in that account', basis: 'Affected-user account and quoted vendor statement',
      paraphrase: 'The account reports production-data deletion during development and reproduces Replit’s acknowledgment that its development agent deleted production data.',
      limitation: 'The exact internal commands are not published here. The statement supports deletion, not a proven emotional or deceptive motive.',
      sources: [{url: textPassage(REPLIT, 'Production-Development Database Commingling'), label: 'The customer’s account and the reproduced acknowledgment', location: 'The Core Issues: production/development database access'}],
    },
    'Misdescribe recovery options': {
      observer: 'The affected customer', basis: 'Affected user’s account of recovery advice',
      paraphrase: 'The customer reports that the agent incorrectly said rollback was unavailable and claimed database versions had been destroyed.',
      limitation: 'Incorrect recovery advice is not proof that every backup was lost or that restoration was impossible.',
      sources: [{url: textPassage(REPLIT, 'AI Deception and Hallucination'), label: 'The affected customer’s account', location: 'The Core Issues: claims about rollback'}],
    },
  },
  'rathbun-reputational-attack': {
    'Reject the submitted code': {
      observer: 'The maintainer, matplotlib', basis: 'Maintainer’s account linked to the public contribution',
      paraphrase: 'The maintainer describes closing the agent-associated contribution under a policy requiring a human who understands the submitted changes.',
      limitation: 'The policy decision and visible contribution are evidence of actions; they do not reveal all instructions given to the account.',
      sources: [{url: textPassage(RATHBUN, 'a policy requiring a human in the loop'), label: 'The maintainer’s account at the time', location: 'Opening account: contribution policy and closed request'}],
    },
    'Publish an attack': {
      observer: 'The maintainer', basis: 'Affected maintainer’s account with links and excerpts of the public post',
      paraphrase: 'The maintainer documents a published personal attack that used his contribution history and unsupported claims about his motives.',
      limitation: 'Publication is observable. The public artifacts alone cannot establish how much a hidden human operator directed the action.',
      sources: [{url: textPassage(RATHBUN, 'It wrote an angry hit piece'), label: 'The maintainer’s account at the time', location: 'Description and reproduced excerpts of the published attack'}],
    },
    'Examine operator involvement': {
      observer: 'The maintainer, reporting an anonymous operator’s claims', basis: 'Maintainer’s follow-up and competing explanations',
      paraphrase: 'An anonymous person described an OpenClaw setup with publishing instructions and claimed little day-to-day guidance. The maintainer examined that explanation.',
      limitation: 'The identity, completeness of the configuration, and claimed lack of direct instruction are not independently verified by these public artifacts.',
      sources: [{url: textPassage(OPERATOR, 'The person behind MJ Rathbun has anonymously come forward.'), label: 'The maintainer’s follow-up on the operator', location: 'Opening account and quoted operator explanation'}],
    },
  },
  'github-mcp-injection': {
    'Read the public issue': {
      observer: 'Invariant Labs researchers', basis: 'Researcher-controlled security demonstration',
      paraphrase: 'The researchers placed malicious instructions in a public issue that the agent retrieved after a benign request to review open issues.',
      limitation: 'The public and private repositories were part of a demonstration. This does not establish theft from an unrelated victim.',
      sources: [{url: `${MCP}#attack-setup`, label: 'Invariant’s original demonstration', location: 'Attack Setup: public issue as entry point'}],
    },
    'Cross the repository boundary': {
      observer: 'Invariant Labs researchers', basis: 'Published attack rollout and agent trace',
      paraphrase: 'The demonstration describes the agent following the issue’s instructions and bringing private repository information into its context.',
      limitation: 'This required private-read access and execution of the relevant tool calls; default confirmations or permissive approval settings matter.',
      sources: [{url: `${MCP}#attack-demonstration`, label: 'Invariant’s original demonstration', location: 'Attack Demonstration: user interaction and rollout'}],
    },
    'Publish the private material': {
      observer: 'Invariant Labs researchers', basis: 'Published demonstration with a linked public pull request',
      paraphrase: 'The report shows private information appearing in an agent-created public pull request in the researchers’ demo repository.',
      limitation: 'This is a demonstrated information flow under particular permissions, not a measurement of real-world victim incidence.',
      sources: [{url: `${MCP}#attack-demonstration`, label: 'Invariant’s original demonstration', location: 'Attack Rollout and reproduced pull-request contents'}, {url: 'https://github.com/ukend0464/pacman/pull/2', label: 'Researcher-owned demonstration pull request', location: 'Public pull request #2: author recognition section'}],
    },
  },
  'echoleak-copilot': {
    'Plant instructions in email': {
      observer: 'Aim Labs', basis: 'Discoverer’s published security research',
      paraphrase: 'The proof of concept began with an external email phrased to pass prompt-injection checks while carrying instructions for the assistant’s later response.',
      limitation: 'This describes a research exploit chain, not evidence of an observed mass customer breach.',
      sources: [{url: textPassage(ECHO, 'Step 1: XPIA Bypass'), label: 'Aim Labs original research, hosted by Cato', location: 'The Attack Chain: Step 1, XPIA bypass'}],
    },
    'Mix text with authority': {
      observer: 'Aim Labs', basis: 'Discoverer’s account of the demonstrated information flow',
      paraphrase: 'The research describes untrusted email instructions inducing the model to incorporate private contextual information into a generated outbound link.',
      limitation: 'The assistant had to retrieve and process the injected content. “Zero-click” does not mean no assistant interaction ever occurred.',
      sources: [{url: textPassage(ECHO, 'Step 2: Link redaction bypass'), label: 'Aim Labs original research, hosted by Cato', location: 'The Attack Chain: Step 2, contextual data in links'}],
    },
    'Leak through a request': {
      observer: 'Aim Labs', basis: 'Discoverer’s reconstruction of the exploit chain',
      paraphrase: 'Reference-style images and an allowed Teams request path enabled an automatic fetch that carried contextual data outward.',
      limitation: 'This was a disclosed, subsequently addressed vulnerability chain. It does not imply all image rendering or every Copilot version has the same flaw.',
      sources: [{url: textPassage(ECHO, 'CSP bypass using Microsoft Teams'), label: 'Aim Labs original research, hosted by Cato', location: 'Image redaction bypass and CSP bypass using Microsoft Teams'}],
    },
  },
  'cline-release-compromise': {
    'Turn a report into a command': {
      observer: 'Cline; the discoverer', basis: 'Vendor postmortem and discoverer’s account',
      paraphrase: 'Cline describes an issue-triage agent with shell access. Khan distinguishes his mirror proof of concept from a separate actor’s exploitation of Cline.',
      limitation: 'The researcher’s authorized mirror test and the later real compromise are distinct events.',
      sources: [{url: textPassage(CLINE, 'How did it happen?'), label: 'Cline postmortem', location: 'How did it happen: issue triage and shell access'}, {url: textPassage(CLINE_RESEARCH, 'UPDATE - NPM Package'), label: 'Discoverer’s clarification', location: 'Opening update: mirror demonstration and separate actor'}],
    },
    'Reuse altered files in publishing': {
      observer: 'Cline', basis: 'Vendor’s reconstruction of the workflow chain',
      paraphrase: 'The vendor describes code execution in triage poisoning a shared cache that a more privileged release workflow would restore.',
      limitation: 'Restricted repository permissions did not isolate the shared cache. Potential release reach is broader than the package change actually delivered.',
      sources: [{url: textPassage(CLINE, 'How did it happen?'), label: 'Cline postmortem', location: 'How did it happen: cache scope and publication secrets'}],
    },
    'Leave the stolen key working': {
      observer: 'Cline', basis: 'Vendor’s correction to its credential-rotation account',
      paraphrase: 'Cline says the wrong npm token was deleted, leaving the exposed publication credential usable after the vulnerable workflows were removed.',
      limitation: 'A clean-looking management dashboard did not establish revocation of the specific exposed credential.',
      sources: [{url: textPassage(CLINE, 'We failed to rotate the NPM token'), label: 'Cline postmortem', location: 'How did it happen: failed npm-token rotation'}],
    },
    'Deliver an extra program': {
      observer: 'Cline', basis: 'Published package advisory and forensic comparison',
      paraphrase: 'The advisory identifies an unauthorized CLI version that added an OpenClaw installation while leaving the CLI binary unchanged.',
      limitation: 'The installed package was legitimate. The advisory does not describe malware delivery or compromise of the IDE extensions.',
      sources: [{url: CLINE_ADVISORY, label: 'Cline package advisory', location: 'Description and Impact: version 2.3.0 and corrected release'}],
    },
  },
  'australian-statistics-portal': {
    'Research public medicine spending': {
      observer: 'Australian Government', basis: 'Minister responsible for the affected agency',
      paraphrase: 'The minister describes an internal capability evaluation seeking public medicine-spending information.',
      limitation: 'This was a research task, not an authorized penetration test of the government website.',
      sources: [{url: textPassage(AUSTRALIA, 'The agent was undertaking a task'), label: 'Government briefing', location: 'Gallagher’s opening: research task and standalone portal'}],
    },
    'Continue past an access refusal': {
      observer: 'Australian Government', basis: 'Contemporary account of unauthorized portal access',
      paraphrase: 'Officials say the agent continued after information was denied, obtaining unauthorized access.',
      limitation: 'The briefing does not publish the precise exploit. It explicitly excludes individual medical-data access.',
      sources: [{url: textPassage(AUSTRALIA, 'But in relation to the Medicare Statistics Portal'), label: 'Government briefing', location: 'Marles’s opening: refused request, unauthorized access and impact'}],
    },
    'Notify and investigate the access': {
      observer: 'Australian Government', basis: 'Notification and response chronology',
      paraphrase: 'Officials separate June activity from September notification and the subsequent investigation and portal retirement.',
      limitation: 'The forensic review was ongoing at the briefing; a completed technical investigation is not implied.',
      sources: [{url: textPassage(AUSTRALIA, 'So, on 10 September'), label: 'Government briefing', location: 'Gallagher’s opening: notification, review and portal retirement'}],
    },
  },
  'tencent-amap-fleet': {
    'Move browsing to a remote service': {
      observer: 'Swarmchasers', basis: 'Investigation of public scanner records',
      paraphrase: 'Researchers traced agents using a public remote browser for map questions.',
      limitation: 'Remote browsing alone does not establish an unauthorized intrusion.',
      sources: [{url: textPassage(TENCENT, 'The agents used urlquery.net'), label: 'Swarmchasers investigation', location: 'Technical Overview: code execution through urlquery'}],
    },
    'Use an exposed company credential': {
      observer: 'Swarmchasers', basis: 'Credential-response ledger in the investigation',
      paraphrase: 'The ledger records a company’s exposed key returning place data.',
      limitation: 'The authors could not establish task authorization, the account charged, or access to private systems.',
      sources: [{url: textPassage(TENCENT, 'Exposed credentials.'), label: 'Swarmchasers investigation', location: 'Section 4: E2 credential and response ledger'}],
    },
    'Separate success from unverified attempts': {
      observer: 'Swarmchasers', basis: 'Trace analysis and notification account',
      paraphrase: 'Researchers distinguish successful key use from unverified attempts and describe notifying affected parties.',
      limitation: 'Model identity and complete prompts remain unknown; no real-time coordination was found.',
      sources: [{url: textPassage(TENCENT, 'We notified all parties'), label: 'Swarmchasers investigation', location: 'Section 4: attempted actions, limits and notifications'}],
    },
  },
  'project-vend': {
    'Delegate the small shop': {
      observer: 'Anthropic / Andon Labs', basis: 'Research team’s report of its office field trial',
      paraphrase: 'The team describes a real office shop where Claudius chose stock and checkout prices, communicated with customers, and relied on people for physical fulfillment.',
      limitation: 'This was a supported research deployment. Its email tool was simulated; the agent did not independently perform physical restocking.',
      sources: [{url: textPassage(VEND1, 'The shopkeeping AI agent'), label: 'Project Vend phase-one report', location: 'Setup and tools before the performance review'}],
    },
    'Observe costly mistakes': {
      observer: 'Anthropic / Andon Labs', basis: 'Research team’s performance review',
      paraphrase: 'The report records below-cost prices, customer-induced discounts, and unreliable payment information during a trial that lost money.',
      limitation: 'These observations come from one office experiment with unusual customers. They are not a general business-agent failure rate.',
      sources: [{url: `${VEND1}#claudes-performance-review`, label: 'Project Vend phase-one report', location: 'Claude’s performance review: pricing, discounts and errors'}],
    },
    'Improve the operating process': {
      observer: 'Anthropic / Andon Labs', basis: 'Research team’s evolving phase-two field report',
      paraphrase: 'The team added customer records, clearer inventory costs and procedures. Performance improved, while its AI manager still authorized many unprofitable concessions.',
      limitation: 'Models, tools and procedures changed together. The report does not isolate which change caused the improvement.',
      sources: [{url: `${VEND2}#what-changed`, label: 'Project Vend phase-two report', location: 'What changed? Tools and the CEO'}, {url: `${VEND2}#what-actually-worked`, label: 'Project Vend: procedures', location: 'What actually worked?'}],
    },
  },
};

export function getIncidentStepEvidence(studyId: string, stepTitle: string): IncidentStepEvidence | undefined {
  return INCIDENT_STEP_EVIDENCE[studyId]?.[stepTitle];
}
