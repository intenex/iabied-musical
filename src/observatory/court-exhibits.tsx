import {CourtNavigation} from './CourtNavigation.tsx';
import {CourtBackdoor} from './CourtBackdoor.tsx';
import {FIRST_COURT_EVIDENCE,FIRST_COURT_CHOICES,firstCourtResponse} from './court-inference-model.ts';
import type {CourtExhibitDefinition} from './court-exhibit-types.ts';
import {SYSTEMS_COURT_EXHIBITS} from './court-systems-exhibits.tsx';
import {BEHAVIOR_COURT_EXHIBITS} from './court-behavior-exhibits.tsx';

const first:CourtExhibitDefinition={
  id:'visible-behavior',evidence:FIRST_COURT_EVIDENCE,choices:FIRST_COURT_CHOICES,
  respond(choice,source){
    const selected=FIRST_COURT_CHOICES.find(item=>item.id===choice)?.id??'open';
    const sleeper=source==='sleeper-agents',gap=selected==='rate'||selected==='all';
    return {...firstCourtResponse(selected,source),scope:{
      inside:sleeper?'Planted rule + tested retraining':'Changed guide + retained skill',
      outside:selected==='rate'?'Future catastrophe frequency':selected==='all'?'Every possible safeguard':sleeper?'Unplanted rules + other defenses':'New training + safeguards',
      note:selected==='rate'?'Needs a relevant sample':selected==='all'?'Needs new defense comparisons':'Needs a further test',
      kind:gap?'gap':'next',
    }};
  },
  render:source=>source==='sleeper-agents'?<CourtBackdoor/>:<CourtNavigation/>,
};

export const COURT_EXHIBITS:CourtExhibitDefinition[]=[first,...BEHAVIOR_COURT_EXHIBITS,...SYSTEMS_COURT_EXHIBITS];
export function getCourtExhibit(id:string){return COURT_EXHIBITS.find(exhibit=>exhibit.id===id);}
