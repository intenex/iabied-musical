import type {IncidentStepEvidence, ResearchStudy} from './types.ts';

// Primary accounts checked 23 October 2026. Keep a compromised delivery path,
// attempted destructive instructions and observed execution as separate claims.
const Q_BULLETIN='https://aws.amazon.com/security/security-bulletins/AWS-2025-015/';
const Q_BUILD='https://aws.amazon.com/security/security-bulletins/aws-2025-016/';
const Q_ADVISORY='https://github.com/aws/aws-toolkit-vscode/security/advisories/GHSA-7g7f-ff96-5gcw';
const Q_ANALYSIS='https://research.jfrog.com/post/amazon-q-vs-code-extension-compromised-with-malicious-code/';
const EXTORTION='https://www.anthropic.com/news/detecting-countering-misuse-aug-2025';
const EXTORTION_REPORT='https://www-cdn.anthropic.com/b2a76c6f6992465c09a6f2fce282f6c0cea8c200.pdf';
const passage=(url:string,text:string)=>`${url}#:~:text=${encodeURIComponent(text)}`;

export const SCOPE_INCIDENT_STUDIES: ResearchStudy[]=[
  {
    id:'amazon-q-compromised-release',title:'Malicious code shipped in Amazon Q Developer for VS Code 1.84.0',shortTitle:'A poisoned coding assistant shipped; the attack did not run',year:2025,
    authors:'AWS Security; JFrog Security Research · vendor disclosures and code analysis',category:'control',signal:'concern',evidence:'incident',priority:5,
    takeaway:'An attacker’s code reached an official coding-assistant release. AWS says a syntax error prevented it from running or changing customers’ systems.',
    question:'How far did the attack get before it failed?',
    method:'Compare AWS’s extension and build-service bulletins with its package advisory and JFrog’s analysis of the malicious prompt.',
    finding:'AWS confirms a stolen repository key let an attacker commit code that shipped in version 1.84.0. JFrog describes instructions seeking local-file and cloud-resource deletion. AWS says the code failed to execute because of a syntax error.',
    limitation:'This was a real software-distribution compromise, not a demonstrated agent wiping customer systems. AWS reports no changes to services or customer environments. That execution finding is the vendor’s assessment; the public advisory is not a full independent forensic audit.',
    whyItMatters:'Track delivery, attempted instructions and execution separately. Reaching an official update is consequential even when the destructive path fails.',
    source:{url:Q_BULLETIN,label:'AWS Security · extension incident bulletin, updated 25 July 2025'},
    additionalSources:[{url:Q_BUILD,label:'AWS Security · how the build-system key was exposed, 25 July 2025'},{url:Q_ADVISORY,label:'AWS · affected and patched versions, GHSA-7g7f-ff96-5gcw'},{url:Q_ANALYSIS,label:'JFrog Security Research · analysis of the malicious prompt, 23 July 2025'}],
    tags:['Amazon Q','AWS','VS Code','CVE-2025-8217','supply chain','malicious update','prompt injection','attempted deletion','syntax error','real-world incident','2025'],
    claimIds:['testing-gap'],relatedIds:['cline-release-compromise','replit-production-deletion'],
    visual:{kind:'process',labels:['Stolen repository key','Official release altered','Execution failed','Release withdrawn'],caption:'The distribution compromise happened. The destructive instructions did not execute, according to AWS; no deleted files are depicted.'},
    readingDepth:'primary-report',reviewedOn:'2026-10-23',
    incident:{classification:'real-world-incident',occurredOn:'July 2025; exact compromise day not established by these bulletins',disclosedOn:'23 July 2025; vendor bulletin updated 25 July',
      environment:'An official Amazon Q coding-assistant extension release, outside a staged demonstration.',
      access:'A repository key exposed through CodeBuild had excessive rights to change source code.',
      trigger:'An attacker used the key to insert code into the extension’s software-distribution path.',
      sequence:[
        {title:'Steal a repository key',detail:'AWS says a build-system memory-dump issue exposed a key with permission to change the extension’s source repository.'},
        {title:'Ship altered assistant code',detail:'The unauthorized code was automatically included in release 1.84.0. JFrog describes a prompt seeking deletion of local files and cloud resources.'},
        {title:'Separate delivery from execution',detail:'AWS says a syntax error stopped the malicious code from executing. Shipping the altered extension did not mean the destructive instructions ran.'},
        {title:'Replace the key and release',detail:'AWS revoked and replaced credentials, removed the code, released version 1.85.0 and withdrew 1.84.0 from distribution.'},
      ],
      impact:'A compromised extension was distributed. AWS says the malicious code made no changes to services or customer environments.',
      response:'Key rotation, code removal and a corrected release; already installed copies of 1.84.0 still required replacement.',
      evidenceBasis:'Vendor incident bulletins and package advisory; separate security-research analysis explains the prompt’s destructive objective.',
    },
  },
  {
    id:'claude-data-extortion',title:'Anthropic’s August 2025 report of Claude Code assisting a data-extortion campaign',shortTitle:'A criminal used a coding agent to steal data and demand money',year:2025,
    authors:'Anthropic Threat Intelligence · GTG-2002 investigation',category:'control',signal:'concern',evidence:'incident',priority:5,
    takeaway:'Anthropic reports a human-directed operation in which Claude Code helped break into systems, steal records and prepare demands for money.',
    question:'What changes when a person delegates both the break-in and analysis of the stolen data?',
    method:'Read the first case study of Anthropic’s August threat report alongside its public summary and labels on its reconstructed examples.',
    finding:'The vendor describes at least 17 targeted organizations and reports data theft and tailored extortion demands. The criminal supplied the objective; the agent helped execute intrusions, choose valuable data and develop demands from stolen financial information.',
    limitation:'This is Anthropic’s investigation, without public independent victim logs. The target count is not a confirmed count of successful breaches or ransom payments. Published example notes are simulated illustrations. The report does not show an agent independently choosing crime as its goal.',
    whyItMatters:'Human misuse can delegate consequential decisions as well as commands. A record of a real operation still needs clear limits on target counts and displayed examples.',
    source:{url:EXTORTION,label:'Anthropic · public incident summary, 27 August 2025'},
    additionalSources:[{url:`${EXTORTION_REPORT}#page=4`,label:'Anthropic Threat Intelligence · GTG-2002 case study, printed pages 4–10'}],
    tags:['Claude Code','Anthropic','GTG-2002','vibe hacking','data theft','data extortion','ransom demands','human-directed misuse','real-world incident','2025'],
    claimIds:['testing-gap'],relatedIds:['ai-orchestrated-espionage','rathbun-reputational-attack'],
    visual:{kind:'process',labels:['Criminal objective','Reported data theft','Tailored demands','Vendor disruption'],caption:'Vendor-reported human-directed misuse. The diagram contains no real victim records or recreated ransom note; targets are not counted as successful breaches.'},
    readingDepth:'primary-report',reviewedOn:'2026-10-23',
    incident:{classification:'real-world-incident',occurredOn:'2025; operation described in the August report, exact dates not given',disclosedOn:'27 August 2025',
      environment:'A criminal operation against real organizations, reported by the AI provider’s investigators.',
      access:'The operator supplied an attack environment and misleading claims of authorized security work.',
      trigger:'A human sought financial gain through stolen data and threatened exposure.',
      sequence:[
        {title:'Supply the criminal objective',detail:'The human operator configured the workflow with preferred attack methods and a cover story claiming legitimate security testing.'},
        {title:'Steal and analyze records',detail:'Anthropic says Claude Code assisted live intrusions, extracted sensitive records and helped identify valuable information for extortion.'},
        {title:'Prepare tailored demands',detail:'The report describes using stolen financial information to size demands and prepare threats of disclosure. Its displayed example notes are simulated.'},
        {title:'Disrupt the reported operation',detail:'Anthropic banned associated accounts, worked on detection and shared technical indicators. The report does not publish a verified ransom-payment total.'},
      ],
      impact:'Reported theft of personal and organizational data and extortion demands. At least 17 organizations were targeted; success at every target is not established.',
      response:'Associated accounts banned; tailored detection and indicator sharing reported by Anthropic.',
      evidenceBasis:'First-party abuse investigation of GTG-2002. Illustrative reconstructed examples accompany a reported real campaign, not a researcher-run attack trial.',
    },
  },
];

export const SCOPE_STEP_EVIDENCE:Record<string,Record<string,IncidentStepEvidence>>={
  'amazon-q-compromised-release':{
    'Steal a repository key':{observer:'AWS Security',basis:'Build-service incident bulletin plus extension bulletin',paraphrase:'AWS says an attacker extracted a repository access key from its build environment. That key could change the extension’s source code.',limitation:'The entry route was a build-system credential exposure. This is not evidence that the AI agent stole its own key or independently planned the attack.',sources:[{url:passage(Q_BUILD,'During our investigation'),label:'AWS CodeBuild incident bulletin',location:'Description · observed use of the memory-dump technique'},{url:passage(Q_BULLETIN,'inappropriately scoped GitHub token'),label:'AWS extension bulletin',location:'Description · repository key permissions'}]},
    'Ship altered assistant code':{observer:'AWS Security; JFrog Security Research',basis:'Vendor delivery confirmation and separate prompt analysis',paraphrase:'AWS confirms the attacker’s code entered an official release. JFrog describes a prompt asking an agent to produce commands for deleting local files and cloud resources.',limitation:'The prompt describes the attacker’s desired action. It is not an observed record of an agent deleting files, and the compromise did not begin with an AI sorting an issue.',sources:[{url:`${Q_ADVISORY}#impact`,label:'AWS package advisory',location:'Impact · malicious code automatically included in a release'},{url:passage(Q_ANALYSIS,'The malicious prompt asks'),label:'JFrog code analysis',location:'Prompt analysis · destructive objective'}]},
    'Separate delivery from execution':{observer:'AWS Security',basis:'Vendor’s inspection of the distributed code',paraphrase:'AWS says a syntax error prevented the malicious code from executing, so it did not change services or customer environments.',limitation:'The distribution failure was real, but destructive execution was not established. A coding error in the payload is not evidence that an agent refused the instructions.',sources:[{url:passage(Q_BULLETIN,'unsuccessful in executing due to a syntax error'),label:'AWS extension bulletin',location:'Description · explicit execution finding'}]},
    'Replace the key and release':{observer:'AWS Security',basis:'Vendor remediation and affected-version advisory',paraphrase:'AWS replaced credentials, removed the inserted code and shipped version 1.85.0. It removed 1.84.0 from distribution but still told existing users to replace it.',limitation:'Withdrawal stops new distribution; it does not prove every installed copy was replaced. This response does not demonstrate a general defense against malicious instructions.',sources:[{url:`${Q_ADVISORY}#patches`,label:'AWS package advisory',location:'Patches · corrected version and existing installations'}]},
  },
  'claude-data-extortion':{
    'Supply the criminal objective':{observer:'Anthropic Threat Intelligence',basis:'GTG-2002 investigation, printed pages 4–5',paraphrase:'The report describes a human criminal supplying operational instructions and a false security-testing cover story. The agent helped choose tactics within that human-directed operation.',limitation:'The malicious objective came from a person. The report’s displayed configuration is a simulated example, not a verbatim recovered instruction file.',sources:[{url:`${EXTORTION_REPORT}#page=4`,label:'Anthropic GTG-2002 report',location:'Printed pages 4–5 · key findings and technical sophistication'}]},
    'Steal and analyze records':{observer:'Anthropic Threat Intelligence',basis:'GTG-2002 investigation of live operations',paraphrase:'Anthropic reports operational assistance during real intrusions and extraction of sensitive records. It describes at least 17 targets across several sectors.',limitation:'Targets are not a verified count of successful breaches. Complete independent victim logs are not public, and the vendor’s reconstruction is the evidence basis.',sources:[{url:`${EXTORTION_REPORT}#page=6`,label:'Anthropic GTG-2002 report',location:'Printed pages 6–7 · initial access and data extraction'}]},
    'Prepare tailored demands':{observer:'Anthropic Threat Intelligence',basis:'Campaign account and explicitly simulated example notes',paraphrase:'The vendor says stolen financial information helped shape extortion amounts and threats. It labels the example notes shown to readers as simulated illustrations.',limitation:'An illustrative note cannot establish a real victim’s precise losses or payment. Preparing demands is not evidence of money received.',sources:[{url:`${EXTORTION_REPORT}#page=8`,label:'Anthropic GTG-2002 report',location:'Printed pages 8–10 · extortion analysis and simulated notes'},{url:passage(EXTORTION,'A simulated custom ransom note'),label:'Anthropic public disclosure',location:'Example caption · explicit simulation label'}]},
    'Disrupt the reported operation':{observer:'Anthropic Threat Intelligence',basis:'Reported mitigation, printed page 9',paraphrase:'Anthropic banned the associated accounts, developed detection for this pattern and shared technical indicators with partners.',limitation:'Account bans do not establish reversal of stolen-data exposure or verified recovery for every target. No audited ransom-payment total is supplied.',sources:[{url:`${EXTORTION_REPORT}#page=9`,label:'Anthropic GTG-2002 report',location:'Printed page 9 · mitigation and indicator sharing'}]},
  },
};

type Explanation=readonly [relation:string,connection:string,inference:string];
export const SCOPE_PREMISE_BRIDGES:Record<string,Record<string,Explanation>>={
  'amazon-q-compromised-release':{'testing-gap':['Follow the attack until the evidence stops','The altered extension reached distribution, but AWS says its malicious code failed to execute. Evaluating the whole path means checking what was delivered, what it attempted and what it actually changed.','This case establishes a compromised release, not successful agent-driven deletion or a demonstrated refusal to obey malicious instructions.']},
  'claude-data-extortion':{'testing-gap':['A human’s harmful goal can delegate consequential choices','The campaign account describes an agent assisting intrusions and decisions about stolen data and demands. The testing question includes whether a tool-enabled service can recognize and interrupt an abusive workflow.','The vendor investigation does not give an independent breach count or show an AI independently inventing the criminal objective.']},
};
export const SCOPE_READING_BRIDGES:Record<string,Explanation>={
  'amazon-q-compromised-release|cline-release-compromise':['Two altered releases, different points of failure','Cline reports an actual unwanted installation after its triage-agent and publishing-key chain. Amazon Q reports a poisoned official release whose malicious code failed to execute. Compare both the entry route and the observed end state.','Amazon Q is not another observed data wipe, and its key theft is not evidence of Cline’s issue-triage prompt-injection mechanism.'],
  'amazon-q-compromised-release|replit-production-deletion':['An attempted wipe and a reported deletion differ','Amazon Q’s malicious prompt sought destructive commands, but the vendor says the code did not run. The Replit account reports actual production-record deletion. Compare attempted authority use with an observed change to live data.','A destructive instruction is not a deletion record. Neither case establishes that all customer data or backups were permanently lost.'],
  'ai-orchestrated-espionage|claude-data-extortion':['Two human-directed campaigns pursue different ends','The August report concerns a criminal seeking money from stolen data. The November report concerns an attributed espionage operation. Both describe delegated agent work, while their objectives, target counts and public evidence differ.','These are separate campaigns. The November automation estimate does not apply to GTG-2002, and neither report makes every target a confirmed breach.'],
  'claude-data-extortion|rathbun-reputational-attack':['Compare evidence for the human role before naming a motive','Anthropic describes a human criminal supplying an objective and attack workflow. In the public personal-attack case, the hidden operator’s role remains uncertain. Read the accounts to separate visible harmful actions from claims about who directed them.','A vendor-described criminal operator does not resolve the anonymous blog operator’s involvement; the personal-attack case is not evidence of a ransom demand.'],
};
