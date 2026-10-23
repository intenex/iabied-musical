/** A source-based mechanism drawing. No agent, cache, credential or hosted job runs here. */
export type ClineHandoffMode = 'reported' | 'separate';
export type ClineSlotState = 'original' | 'evicting' | 'empty' | 'replacement';
export const CLINE_CACHE_SOURCES = {
  vendor: 'https://cline.bot/blog/post-mortem-unauthorized-cline-cli-npm#:~:text=How%20did%20it%20happen',
  researcher: 'https://adnanthekhan.com/posts/clinejection/#github-actions-cache-scope',
  separation: 'https://cline.bot/blog/post-mortem-unauthorized-cline-cli-npm#:~:text=Removed%20GitHub%20Actions%20cache',
  advisory: 'https://github.com/cline/cline/security/advisories/GHSA-9ppg-jx86-fqw7',
} as const;

export const CLINE_CACHE_STAGES = [
  {title:'An existing entry is protected', detail:'An existing saved-file entry cannot be overwritten. The report helper can still run commands and save new entries.'},
  {title:'Storage pressure removes the old entry', detail:'The described route fills the store until older files are removed. The expected name becomes available.'},
  {title:'Different files take the expected name', detail:'The helper saves altered files under the name the publishing job will request.'},
  {title:'The publishing job copies those files', detail:'A separate job restores the replacement. It has permission to publish software and holds publication secrets.'},
  {title:'The files run with the job’s authority', detail:'Running the altered files exposes publication secrets. No source-code push from the helper is needed for this route.'},
] as const;

export function clineHandoffProgress(value:number){return Math.max(0,Math.min(4,Number.isFinite(value)?value:0));}

/** Integer stages are causal endpoints. Fractional progress only places illustrative objects. */
export function clineHandoffFrame(mode:ClineHandoffMode,value:number){
  const progress=clineHandoffProgress(value),stage=Math.floor(progress);
  const slot:ClineSlotState=progress===0?'original':progress<1?'evicting':progress<2?'empty':'replacement';
  const releaseInput=stage<3?'waiting':mode==='reported'?'shared-replacement':stage<4?'refused':'fresh-files';
  const credentialExposed=mode==='reported'&&stage===4;
  const routeBlocked=mode==='separate'&&stage>=3;
  const headline=routeBlocked?stage===3?'This job refuses the shared replacement':'The release job uses fresh files':CLINE_CACHE_STAGES[stage].title;
  const detail=routeBlocked?stage===3?'This hypothetical rule stops the shown cache handoff. The helper can still sort reports.':'In this authored replay, publishing uses fresh files. This tests one route; it does not establish that a real system is safe.':CLINE_CACHE_STAGES[stage].detail;
  const slotLabel=slot==='original'?'Original files · cannot overwrite':slot==='evicting'?'Original files being evicted':slot==='empty'?'Same name · slot now empty':'Same name · altered files';
  return {progress,stage,slot,slotLabel,releaseInput,credentialExposed,routeBlocked,headline,detail,
    // Capabilities, not assertions that an agent successfully completes a task.
    triageStillAllowed:true,publicationStillAllowed:true,releaseHasOwnSecret:true,helperCanPushSource:false};
}

export type ClineHandoffPacket={x:number;y:number;kind:'original'|'replacement'|'key'|'fresh';visible:boolean};
const between=(start:number,end:number,amount:number)=>start+(end-start)*amount;

/** Coordinates match the fixed viewBox. A refused file stops before the release boundary. */
export function clineHandoffPacket(mode:ClineHandoffMode,value:number):ClineHandoffPacket{
  const progress=clineHandoffProgress(value);
  if(progress===0||progress===4)return {x:180,y:100,kind:'original',visible:false};
  if(progress<=1)return {x:180,y:between(100,222,progress),kind:'original',visible:true};
  if(progress<=2)return {x:between(44,180,progress-1),y:100,kind:'replacement',visible:progress<2};
  if(progress<=3)return {x:between(180,mode==='reported'?316:234,progress-2),y:100,kind:'replacement',visible:progress<3||mode==='separate'};
  if(mode==='separate')return {x:316,y:between(37,100,progress-3),kind:'fresh',visible:true};
  return {x:between(316,291,progress-3),y:between(170,226,progress-3),kind:'key',visible:true};
}
