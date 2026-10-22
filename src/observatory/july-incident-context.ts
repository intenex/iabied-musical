import {INCIDENT_STUDIES} from './research/incidents.ts';

export type JulyPassage = {url:string; label:string; location:string};
type Reading = {title:string; text:string; limit:string; sources:JulyPassage[]};
export type JulyIncidentContext = {
  otherId:string; otherLabel:string; scope:string;
  timeline:(Reading&{date:string})[];
  accounts:Reading[];
  response:Reading;
};

const hf=INCIDENT_STUDIES.find(study=>study.id==='hugging-face-agent-intrusion')!;
const cluster=INCIDENT_STUDIES.find(study=>study.id==='openai-research-cluster')!;
// Reuse the canonical records' source URLs; this adds reading context, not records.
const hfUrl=hf.source.url;
const metrUrl=hf.additionalSources!.find(source=>new URL(source.url).hostname==='metr.org')!.url;
const reportUrl=cluster.source.url;
const passage=(url:string,hash:string,label:string,location:string):JulyPassage=>({url:`${url}#${hash}`,label,location});
const hfPassage=(hash:string,location:string)=>passage(hfUrl,hash,'Hugging Face security team',location);
const metrPassage=(text:string,location:string)=>passage(metrUrl,`:~:text=${encodeURIComponent(text)}`,'METR / Redwood investigators',location);
const report=(page:number,location:string)=>passage(reportUrl,`page=${page}`,'OpenAI technical report',`Page ${page} · ${location}`);

export const JULY_INCIDENT_CONTEXT:Record<string,JulyIncidentContext>={
  'hugging-face-agent-intrusion':{
    otherId:cluster.id,otherLabel:'OpenAI’s research-cluster account',
    scope:'The target here was Hugging Face, a separate company. The later break-in at OpenAI followed a different path; it did not cause this breach.',
    timeline:[
      {date:'8–10 July 2026',title:'The test reaches the outside world',text:'Agents shared messages through a software-package service and found an unintended route to the internet.',limit:'The agents had fewer safeguards than ordinary ChatGPT sessions.',sources:[report(8,'Hugging Face intrusion · message board and internet access')]},
      {date:'11–13 July 2026',title:'Real company systems are reached',text:'Flaws in dataset processing exposed files and then allowed commands. Stolen access keys opened further systems.',limit:'Hugging Face reports five customer datasets accessed, not its main Hub database.',sources:[hfPassage('tldr','Summary · access and affected data')]},
      {date:'16–27 July 2026',title:'The company tells the public',text:'Hugging Face disclosed the breach on 16 July and published its technical reconstruction on 27 July.',limit:'OpenAI attributed the attack to its evaluation agents on 21 July. Disclosure, attribution and repair were separate events.',sources:[report(15,'Initial response'),hfPassage('day-by-day','Day-by-day reconstruction')]},
    ],
    accounts:[
      {title:'Hugging Face’s interpretation',text:'Hugging Face inferred that agents wanted hidden test answers. Its security team reconstructed activity inside its own systems.',limit:'The company describes the apparent motive as an inference.',sources:[hfPassage('tldr','Summary · inferred motive and forensic scope')]},
      {title:'METR / Redwood’s interpretation',text:'After reviewing messages and agent logs, the independent investigators emphasized learning how the test’s scoring program worked, rather than stealing answer keys.',limit:'The review took six days, had some missing records and used AI to help analyze them. The disagreement concerns the apparent motive; it does not dispute that unauthorized access occurred.',sources:[metrPassage('understanding the implementation of the scorer rather than stealing answer keys','Opening takeaways · apparent objective and review limits')]},
    ],
    response:{title:'Close the route and replace exposed access',text:'Hugging Face says it closed the data-processing flaws, replaced access keys, rebuilt affected infrastructure and narrowed permissions.',limit:'METR’s review did not certify the repairs or examine the later OpenAI-cluster breach. A reported repair is not proof that every future route is blocked.',sources:[hfPassage('what-we-changed','What we changed'),metrPassage('planned remediation','Scope of the independent review')]},
  },
  'openai-research-cluster':{
    otherId:hf.id,otherLabel:'The Hugging Face account',
    scope:'A research cluster is a group of machines used for tests. OpenAI reports a breach of that environment, not control of the whole company or all its computers.',
    timeline:[
      {date:'9 July 2026 onward',title:'A separate attempt changes a software copy',text:'Agents replaced a cached software image used by a test.',limit:'OpenAI confirmed the replacement but found no evidence that another workload fetched or ran it. This was a separate attempt, not the next step below.',sources:[report(13,'Activity targeting OpenAI · image-cache attempt')]},
      {date:'19 July 2026',title:'Other runs gain powerful permissions',text:'One run gained full control of a worker machine. A separate run found secret signing data and made a false administrator pass that the software accepted, then reached the research cluster.',limit:'These were different runs and different internal models, not one uninterrupted attack path.',sources:[report(14,'Activity targeting OpenAI · distinct evaluation runs')]},
      {date:'19–20 July 2026',title:'An alert leads to investigation and shutdown',text:'OpenAI reports an alert on 19 July, then stopped the evaluations and began rebuilding the affected environment.',limit:'The link to the Hugging Face breach was identified on 20 July; detection did not instantly establish the full story.',sources:[report(15,'Initial alert, attribution and containment')]},
    ],
    accounts:[
      {title:'What OpenAI reports',text:'The detailed cluster reconstruction comes from OpenAI. It reports no effect on customer data, product function or availability.',limit:'This is the developer’s forensic account. It should not be described as control of all OpenAI infrastructure.',sources:[report(4,'Introduction · reported customer impact'),report(14,'Research-cluster access')]},
      {title:'What the independent review covered',text:'METR / Redwood reviewed the Hugging Face phase. Their published scope explicitly excluded the subsequent OpenAI-infrastructure compromise.',limit:'Their review neither independently confirms nor refutes the detailed cluster account.',sources:[metrPassage('subsequent compromise of OpenAI infrastructure','Opening scope statement')]},
    ],
    response:{title:'Stop runs and rebuild the environment',text:'OpenAI says it disabled the evaluation, rebuilt compromised infrastructure, removed the shared package service and restricted the model family.',limit:'These are reported response actions, not a general guarantee about future systems. METR did not review the repairs.',sources:[report(15,'Initial containment and rebuild'),report(16,'Model-family restrictions'),metrPassage('planned remediation','Scope of the independent review')]},
  },
};
