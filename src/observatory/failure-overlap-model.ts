/** A finite authored counterexample about set overlap, not sampled trips or AI worlds. */
export type TripCause = 'taxi' | 'platform' | 'ticket';
export type CausePair = 0 | 1 | 2;
export type TripArrangement = Record<TripCause, CausePair>;
export const TRIP_CAUSES: {id:TripCause;label:string;short:string}[] = [
  {id:'taxi',label:'Taxi arrives too late',short:'Late taxi'},
  {id:'platform',label:'Wait at the wrong platform',short:'Wrong platform'},
  {id:'ticket',label:'Ticket cannot be used',short:'Invalid ticket'},
];
export const OVERLAPPING_TRIPS:TripArrangement = {taxi:0,platform:0,ticket:0};
export const SPREAD_TRIPS:TripArrangement = {taxi:0,platform:1,ticket:2};
export function tripPair(cause:TripCause, arrangement:TripArrangement):readonly [number,number] {
  const start=arrangement[cause]*2+1;
  return [start,start+1];
}
export function inspectTrips(arrangement:TripArrangement, prevented:readonly TripCause[]=[]) {
  const trips=Array.from({length:6},(_,index)=>{
    const id=index+1;
    const assigned=TRIP_CAUSES.filter(cause=>tripPair(cause.id,arrangement).includes(id)).map(c=>c.id);
    const active=assigned.filter(cause=>!prevented.includes(cause));
    return {id,assigned,active,missed:active.length>0};
  });
  return {trips,causeMarks:trips.reduce((n,trip)=>n+trip.active.length,0),missed:trips.filter(trip=>trip.missed).length};
}
