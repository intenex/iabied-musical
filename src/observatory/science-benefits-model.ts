/** Reported selected-set observations, never simulated assays or discovery-rate estimates. */
export type ScienceRackId = 'score'|'novelty'|'low';
export const SCIENCE_RACKS = [
  {id:'score',label:'Highest score',hits:40,objective:'Prioritize predicted activity',reason:'Look for many active candidates.'},
  {id:'novelty',label:'Score + novelty',hits:9,objective:'Activity + different chemistry',reason:'Look beyond familiar chemical structures. A smaller hit tally can still serve that goal.'},
  {id:'low',label:'Lowest score',hits:0,objective:'Check low-scoring predictions',reason:'Test the other end of the model’s ranking.'},
] as const;
export const SCIENCE_TESTED = 240;
export const SCIENCE_SOURCES = {
  discovery:{url:'https://people.csail.mit.edu/tommi/papers/s41589-023-01349-8.pdf',label:'Liu et al. · 25 May 2023',location:'pp. 2–3, Extended Data Fig. 1; p. 7, Fig. 4'},
  followup:{url:'https://www.nature.com/articles/s41467-026-75428-4',label:'Pang et al. · 11 July 2026'},
  alphafold:{url:'https://www.nature.com/articles/s41586-021-03819-2',label:'Jumper et al. · 15 July 2021'},
  database:{url:'https://www.ebi.ac.uk/about/news/technology-and-innovation/alphafold-200-million/',label:'EMBL-EBI release · 28 July 2022'},
} as const;
export type ScienceBenchState = {selected:ScienceRackId;opened:ScienceRackId[]};
export const INITIAL_SCIENCE_BENCH:ScienceBenchState = {selected:'score',opened:[]};
export function selectScienceRack(state:ScienceBenchState,selected:ScienceRackId):ScienceBenchState{return {...state,selected};}
export function openScienceRack(state:ScienceBenchState):ScienceBenchState{return state.opened.includes(state.selected)?state:{...state,opened:[...state.opened,state.selected]};}
export function compareScienceRacks(state:ScienceBenchState):ScienceBenchState{return {...state,opened:SCIENCE_RACKS.map(rack=>rack.id)};}
export const scienceRack=(id:ScienceRackId)=>SCIENCE_RACKS.find(rack=>rack.id===id)!;
export type ScienceReceipt='lead'|'patients'|'nothing';
export const SCIENCE_RECEIPTS:Record<ScienceReceipt,{title:string;detail:string}>= {
  lead:{title:'A useful lead, with more work ahead',detail:'The experimental result counts. Carrying it into a patient-benefit claim requires further evidence.'},
  patients:{title:'That claim crosses the evidence boundary',detail:'Bacterial and mouse experiments do not establish human safety or efficacy.'},
  nothing:{title:'That discards a real research benefit',detail:'An experimentally tested lead can be useful before a medicine reaches patients.'},
};
