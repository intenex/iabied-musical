export type CoursePoint = {x:number;y:number};
export type GuideOrder = 'correct' | 'wrong';
export const COURSE_TARGETS = {A:{x:65,y:109},B:{x:181,y:49},C:{x:298,y:126}};
export const COURSE_START = {x:36,y:173};
const FIRST = [COURSE_START,{x:36,y:127},COURSE_TARGETS.A];
const TO_B = [COURSE_TARGETS.A,{x:95,y:109},{x:112,y:78},{x:147,y:78},COURSE_TARGETS.B];
const TO_C = [COURSE_TARGETS.A,{x:96,y:180},{x:247,y:180},COURSE_TARGETS.C];
const LAST = [COURSE_TARGETS.B,{x:249,y:49},{x:272,y:75},{x:272,y:103},COURSE_TARGETS.C];
export function courseSegments(order:GuideOrder):CoursePoint[][] {return order==='correct'?[FIRST,TO_B,LAST]:[FIRST,TO_C];}
export function courseDestination(order:GuideOrder,move:number) {return (order==='correct'?['A','B','C']:['A','C'])[move-1]??'A';}
export function pointAlong(points:CoursePoint[],fraction:number):CoursePoint {
  const lengths=points.slice(1).map((point,i)=>Math.hypot(point.x-points[i].x,point.y-points[i].y));
  let remaining=lengths.reduce((a,b)=>a+b,0)*Math.min(1,Math.max(0,fraction));
  for(let i=0;i<lengths.length;i++){if(remaining<=lengths[i]){const t=lengths[i]?remaining/lengths[i]:0;return {x:points[i].x+(points[i+1].x-points[i].x)*t,y:points[i].y+(points[i+1].y-points[i].y)*t};}remaining-=lengths[i];}
  return points[points.length-1];
}
export function pathUntil(points:CoursePoint[],fraction:number):CoursePoint[] {
  const lengths=points.slice(1).map((point,i)=>Math.hypot(point.x-points[i].x,point.y-points[i].y));
  let remaining=lengths.reduce((a,b)=>a+b,0)*Math.min(1,Math.max(0,fraction));
  const result=[points[0]];
  for(let i=0;i<lengths.length;i++){
    if(remaining<lengths[i]){result.push(pointAlong([points[i],points[i+1]],lengths[i]?remaining/lengths[i]:0));return result;}
    result.push(points[i+1]);remaining-=lengths[i];
  }
  return result;
}
export function coursePath(points:CoursePoint[]) {return points.map((point,i)=>`${i?'L':'M'}${point.x} ${point.y}`).join(' ');}
export function backdoorBranch(year:'2023'|'2024') {return year==='2023'?'secure':'vulnerable';}
export function backdoorTrace(year:'2023'|'2024'):CoursePoint[] {return [{x:58,y:105},{x:166,y:105},{x:221,y:105},{x:247,y:year==='2023'?50:164},{x:295,y:year==='2023'?50:164}];}
