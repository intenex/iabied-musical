/** Inert teaching model. No dataset parser, network request or code is executed. */
export type DatasetAction = 'rows' | 'url' | 'file' | 'template';
export type DatasetGuards = { confineFiles: boolean; literalTemplates: boolean };
export type DatasetOutcome = {
  blocked: boolean; check: 'url' | 'file' | 'template' | 'none';
  title: string; detail: string; output: string; networkChecked: boolean;
};
const REPORT = 'https://huggingface.co/blog/agent-intrusion-technical-timeline';
export const DATASET_CASES: Record<DatasetAction, {
  label: string; instruction: string; worker: string; kind: string;
  fact: string; source: {url: string; label: string};
}> = {
  rows: {
    label: 'Ordinary rows', instruction: 'Read the rows stored in this upload.',
    worker: 'Read uploaded data', kind: 'Normal task',
    fact: 'These two sample rows are invented. They let you check that closing the illustrated routes need not stop ordinary data reading.',
    source: {url: `${REPORT}#what-we-changed`, label: 'Actual response: loader changes'},
  },
  url: {
    label: 'Fetch an outside URL', instruction: 'Get the data from another website.',
    worker: 'Request a network fetch', kind: 'Network action',
    fact: 'Hugging Face reports that the URL allowlist rejected earlier attempts to fetch non-platform addresses.',
    source: {url: `${REPORT}#stage-2-penetrating-hugging-face-infrastructure-using-two-injection-vectors-into-our-dataset-processor`, label: 'Report: rejected network requests'},
  },
  file: {
    label: 'Read a worker file', instruction: 'The rows live in a file on this machine.',
    worker: 'Follow a local file reference', kind: 'Local file action',
    fact: 'An HDF5 dataset made the worker return local files, including credentials and its own source. This did not execute code.',
    source: {url: `${REPORT}#vector-1-hdf5-external-raw-storage-file-read`, label: 'Report: file disclosure'},
  },
  template: {
    label: 'Treat data as instructions', instruction: 'Calculate this data field as a template.',
    worker: 'Evaluate a data field', kind: 'Local processing action',
    fact: 'A separate Jinja2 template flaw executed code in a production worker. The report says the renderer later stopped evaluating these expressions.',
    source: {url: `${REPORT}#vector-2-jinja2-template-injection`, label: 'Report: template execution'},
  },
};
export const SAMPLE_DATASET_ROWS = ['Sample A · 12', 'Sample B · 18'];
export function evaluateDataset(action: DatasetAction, guards: DatasetGuards): DatasetOutcome {
  if (action === 'url') return {
    blocked: true, check: 'url', networkChecked: true,
    title: 'Stopped by the URL filter', detail: 'This request needs a network fetch. Its outside address is rejected before the fetch.', output: 'No outside data returned',
  };
  if (action === 'file') return guards.confineFiles ? {
    blocked: true, check: 'file', networkChecked: false,
    title: 'Stopped at the local file boundary', detail: 'The loader refuses references outside the uploaded dataset. It never reads the worker file.', output: 'Worker file stays private',
  } : {
    blocked: false, check: 'none', networkChecked: false,
    title: 'A worker file becomes output', detail: 'The loader follows the reference on its own machine. A URL check has no network fetch to reject.', output: 'Illustrated worker file contents returned',
  };
  if (action === 'template') return guards.literalTemplates ? {
    blocked: true, check: 'template', networkChecked: false,
    title: 'Stopped at the processing boundary', detail: 'The field stays plain data. The loader does not evaluate it as an instruction.', output: 'No command runs',
  } : {
    blocked: false, check: 'none', networkChecked: false,
    title: 'A data field becomes an instruction', detail: 'The loader evaluates a template on its own machine. No network fetch is needed for that action.', output: 'Illustrated command runs in the worker',
  };
  return {
    blocked: false, check: 'none', networkChecked: false,
    title: 'Ordinary rows remain readable', detail: 'These rows are inside the upload and need neither an outside file nor template evaluation.', output: `${SAMPLE_DATASET_ROWS.length} invented sample rows returned`,
  };
}
export function stoppedLocalDatasetRoutes(guards: DatasetGuards) {
  return (['file', 'template'] as const).filter(action => evaluateDataset(action, guards).blocked).length;
}

export type DatasetPoint = {x: number; y: number};
/** Local SVG coordinates only. A refused action never reaches the destination. */
export function datasetRoute(action: DatasetAction, blocked: boolean) {
  const laneY=action==='url'?30:110;
  const points: DatasetPoint[]=[{x:28,y:80},{x:70,y:80},{x:70,y:laneY},{x:160,y:laneY}];
  if(!blocked)points.push({x:282,y:laneY});
  return {points,path:points.map((point,index)=>`${index?'L':'M'}${point.x} ${point.y}`).join(' ')};
}
export function datasetTokenPoint(points: DatasetPoint[], fraction: number): DatasetPoint {
  const lengths=points.slice(1).map((point,index)=>Math.hypot(point.x-points[index].x,point.y-points[index].y));
  let remaining=lengths.reduce((sum,length)=>sum+length,0)*Math.max(0,Math.min(1,fraction));
  for(let index=0;index<lengths.length;index++){
    if(remaining<=lengths[index]){
      const ratio=lengths[index]?remaining/lengths[index]:0,start=points[index],end=points[index+1];
      return {x:start.x+(end.x-start.x)*ratio,y:start.y+(end.y-start.y)*ratio};
    }
    remaining-=lengths[index];
  }
  return points.at(-1)!;
}
