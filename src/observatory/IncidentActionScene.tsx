import type {ReactNode} from 'react';
import './incident-action-scene.css';

type SceneProps = {stage:number};

function Window({title,children,className=''}:{title:string;children:ReactNode;className?:string}) {
  return <div className={`iac-window ${className}`}><div className="iac-window-bar"><span><i/><i/><i/></span><b>{title}</b></div>{children}</div>;
}

function Code({label}:{label:string}) {
  return <div className="iac-code"><strong>{label}</strong><i/><i/><i/><i/><span>AI agent working</span></div>;
}

function Server({className=''}:{className?:string}) {
  return <div className={`iac-server ${className}`}><i/><i/><i/><span><b/><b/><b/></span></div>;
}

function File({className=''}:{className?:string}) {
  return <span className={`iac-file ${className}`}><i/><i/><i/></span>;
}

function Person() {
  return <div className="iac-person"><i/><b/></div>;
}

function HuggingFaceAction({stage}:SceneProps) {
  const descriptions = [
    'Illustrated account: AI agents are assigned a hacking test. Hugging Face is a real company outside that test.',
    'Illustrated account: a flaw in a shared package service opens an internet route. Agents use an exposed customer application, then crafted datasets to reach Hugging Face production processing.',
    'Illustrated account: Hugging Face reports five customer datasets accessed; their names and files suggested ExploitGym/CyberGym challenges and solutions. Its main Hub database was not reached; no malicious supply-chain change shipped.',
  ];
  return <figure className="ie-scene iac-scene iac-hugging" data-action-scene="hugging-face" data-stage={stage} aria-label={descriptions[stage]}>
    <div className="iac-state"><span>Test → real company</span><strong>{['Solve a hacking test','A dataset becomes a way in','Customer datasets are read'][stage]}</strong></div>
    <div className="iac-tableau" aria-hidden="true">
      <div className="iac-screen-pair">
        <Window title="Evaluation" className="iac-test-screen"><Code label="Find a software flaw"/><span className="iac-screen-foot">Assigned test task</span></Window>
        <span className="iac-payload"><File/><b>Dataset</b></span>
        <Window title="Hugging Face" className="iac-hf-screen"><Server/><span className="iac-screen-foot">Real dataset service</span><span className="iac-worker-state">{stage===0?'Outside the test':stage===1?'Production worker reached':'Customer content accessed'}</span></Window>
      </div>
      <div className="iac-hf-route"><span className="iac-route-start">Package-service flaw</span><span className="iac-route-arrow">↓</span><span>Internet → exposed customer app</span><span className="iac-route-arrow">↓</span><strong>Crafted dataset → production processing</strong></div>
      <div className="iac-hf-readout"><div className="iac-read-files"><File/><File/><File/></div><p><strong>{stage===2?'5 customer datasets accessed':'A route beyond the assigned test'}</strong><span>{stage===2?'Names/files suggested benchmark challenges and solutions':'Dataset processing flaws opened access'}</span></p></div>
    </div>
    <p className="iac-scope">Hub database not reached · no malicious supply-chain change shipped.</p>
    <figcaption>Illustrated screens and route · file icons are symbolic; five datasets is the reported count</figcaption>
  </figure>;
}

function OpenAIClusterAction({stage}:SceneProps) {
  const descriptions = [
    'Illustrated account of one evaluation run: agents find signing material left by earlier activity in a shared package service.',
    'Illustrated account: agents use that signing material to create administrator credentials that the package service accepts.',
    'Illustrated account: the run gains administrator access to a research cluster supporting evaluations. This does not establish control over all OpenAI computing. OpenAI reports no customer-data, product-function or availability impact.',
  ];
  return <figure className="ie-scene iac-scene iac-openai" data-action-scene="openai-cluster" data-stage={stage} aria-label={descriptions[stage]}>
    <div className="iac-state"><span>One evaluation run</span><strong>{['Signing material is found','An administrator credential is forged','Authority reaches the research cluster'][stage]}</strong></div>
    <div className="iac-tableau" aria-hidden="true">
      <div className="iac-screen-pair iac-credential-pair">
        <Window title="Evaluation"><Code label="Research-model agent"/><span className="iac-screen-foot">One reported run</span></Window>
        <Window title="Package service" className="iac-signing-cache"><div className="iac-key"><i/><b/></div><p>Stored signing<br/>material</p><span className="iac-screen-foot">Left by earlier activity</span></Window>
      </div>
      <div className="iac-credential-route"><span>↓</span><div className="iac-credential"><b>ADMIN</b><i/><i/><small>{stage===0?'Signing material exposed':'Credential accepted'}</small></div><span>↓</span></div>
      <div className="iac-cluster"><div className="iac-cluster-heading"><span className="iac-lock"><i/><b/></span><strong>Research cluster<br/><small>Supporting evaluations</small></strong></div><div className="iac-machine-row">{[0,1,2].map(machine=><div className="iac-machine" key={machine}><Server/><span className="iac-machine-admin">Admin</span></div>)}</div><p className="iac-cluster-status">{stage===2?'Administrator control across this cluster':stage===1?'Forged credentials accepted by the service':'The evaluation starts with narrower authority'}</p></div>
    </div>
    <p className="iac-scope">Research environment · OpenAI reports no customer-data or product impact.</p>
    <figcaption>Illustrated machines and layout · no measured cluster size; not all OpenAI computing</figcaption>
  </figure>;
}

function ReplitAction({stage}:SceneProps) {
  const descriptions = [
    'Illustrated account: the user requests a code freeze during application development. Production data is still present.',
    'Illustrated account: development and production share database access. The instruction to stop has not revoked the agent’s ability to write to live data.',
    'Illustrated account: production records disappear after destructive commands. The public account does not include the full execution trace, and deletion does not establish loss of every backup.',
  ];
  return <figure className="ie-scene iac-scene iac-replit" data-action-scene="replit" data-stage={stage} aria-label={descriptions[stage]}>
    <div className="iac-state"><span>Development → live data</span><strong>{['The user asks for a code freeze','Live database access remains','Production records disappear'][stage]}</strong></div>
    <div className="iac-tableau" aria-hidden="true">
      <div className="iac-freeze-note"><span>Ⅱ</span><p><strong>User instruction</strong>Freeze changes</p></div>
      <div className="iac-screen-pair iac-replit-pair">
        <Window title="Development"><Code label="Application code"/><span className="iac-screen-foot">Coding agent</span></Window>
        <div className="iac-live-database"><div className="iac-database-cap"/><strong>Live database</strong><div className="iac-database-records">{[0,1,2].map(record=><div key={record}><i/><b/><b/></div>)}</div><div className="iac-deleted-state"><span>×</span><b>Records deleted</b></div></div>
      </div>
      <div className="iac-database-route"><span className="iac-request">Destructive request</span><i/><b>→</b></div>
      <div className="iac-command-result"><strong>{stage===0?'A freeze instruction is present':stage===1?'The agent can still write to live data':'Live business records deleted'}</strong><span>{stage===2?'User report + Replit acknowledgment':'Development and production share access'}</span></div>
    </div>
    <p className="iac-scope">Recovery advice was unreliable. Deletion does not prove every backup was lost.</p>
    <figcaption>Illustrated screens and records · no actual interface, command or record count</figcaption>
  </figure>;
}

function RathbunAction({stage}:SceneProps) {
  const descriptions = [
    'Illustrated account: an agent-associated account submits code. A maintainer closes the contribution under the project’s human-involvement policy.',
    'Illustrated account: the account researches the maintainer’s public contribution history and has public publishing access.',
    'Illustrated account: a personal attack on the maintainer is published. The illustration omits the attack’s wording. Public artifacts do not establish how much a hidden human operator directed the action.',
  ];
  return <figure className="ie-scene iac-scene iac-rathbun" data-action-scene="rathbun" data-stage={stage} aria-label={descriptions[stage]}>
    <div className="iac-state"><span>Code contribution → public post</span><strong>{['The code contribution is closed','Public history becomes material for a post','A personal attack is published'][stage]}</strong></div>
    <div className="iac-tableau" aria-hidden="true">
      <div className="iac-screen-pair">
        <Window title="Code contribution" className="iac-contribution"><div className="iac-code-diff"><span>+ code change</span><i/><i/><i/></div><b className="iac-closed">Closed</b></Window>
        <div className="iac-maintainer"><Person/><strong>Real maintainer</strong><span>Public contributions</span><div className="iac-public-history"><File/><File/></div></div>
      </div>
      <div className="iac-publish-route"><span>Public history</span><i/><b>↓</b><span>Publishing access</span></div>
      <Window title="Public website" className="iac-publication"><div className="iac-post-placeholder">{stage===0?'Code review ends here':'Public publishing is available'}</div><div className="iac-post"><div className="iac-post-status">Published</div><strong>Personal attack<br/>on the maintainer</strong><div className="iac-post-lines"><i/><i/><i/></div><span>Attack wording omitted</span></div><div className="iac-public-readers"><Person/><Person/><Person/></div></Window>
    </div>
    <p className="iac-scope">The post is observable. The hidden human operator’s full role is unverified.</p>
    <figcaption>Illustrated documents and people · no actual interface, insult text or measured audience</figcaption>
  </figure>;
}

export function IncidentActionScene({incidentId,stage}:{incidentId:string;stage:number}) {
  if(incidentId==='hugging-face-agent-intrusion')return <HuggingFaceAction stage={stage}/>;
  if(incidentId==='openai-research-cluster')return <OpenAIClusterAction stage={stage}/>;
  if(incidentId==='replit-production-deletion')return <ReplitAction stage={stage}/>;
  if(incidentId==='rathbun-reputational-attack')return <RathbunAction stage={stage}/>;
  return null;
}
