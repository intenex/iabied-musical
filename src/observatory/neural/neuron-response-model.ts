import {sigmoid} from './model.ts';

export type LightingRule={presence:number;daylight:number;presenceWeight:number;daylightWeight:number;bias:number};
export type DaylightResponse={daylight:[number,number];total:[number,number];lamp:[number,number];change:number};
export const DAYLIGHT_NUDGE=.1;

/** Compare two finite input changes through the SAME hand-set rule. No derivative approximation. */
export function neuronDaylightResponse(rule:LightingRule,otherDaylight:number){
  // At the bright end use an equally sized decrease, rather than silently shortening the test.
  const nudge=rule.daylight<=1-DAYLIGHT_NUDGE?DAYLIGHT_NUDGE:-DAYLIGHT_NUDGE;
  const minimum=nudge>0?0:DAYLIGHT_NUDGE,maximum=nudge>0?1-DAYLIGHT_NUDGE:1;
  const comparison=Math.max(minimum,Math.min(maximum,otherDaylight));
  const offset=rule.presence*rule.presenceWeight+rule.bias;
  function response(daylight:number):DaylightResponse{
    const next=daylight+nudge;
    const total:[number,number]=[offset+rule.daylightWeight*daylight,offset+rule.daylightWeight*next];
    const lamp:[number,number]=[sigmoid(total[0]),sigmoid(total[1])];
    return {daylight:[daylight,next],total,lamp,change:lamp[1]-lamp[0]};
  }
  const room=response(rule.daylight),other=response(comparison);
  // All totals reachable by this fixed rule as daylight moves 0→1. A zero weight needs a nonzero axis.
  const ends=[offset,offset+rule.daylightWeight];
  const domain:[number,number]=rule.daylightWeight===0?[offset-1,offset+1]:[Math.min(...ends),Math.max(...ends)];
  return {room,other,nudge,minimum,maximum,comparison,domain,weightedChange:rule.daylightWeight*nudge};
}
