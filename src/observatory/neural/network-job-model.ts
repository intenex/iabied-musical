import {forward,type Network} from './model.ts';

/** Disconnect only outgoing routes. Hidden calculations and all stored weights stay intact. */
export function networkWithDisconnectedRoutes(network:Network,disconnected:readonly number[]):Network{
  return {...network,v:network.v.map((weight,index)=>disconnected.includes(index)?0:weight)};
}

/** The illustrations follow this exact calculation; they never provide image inputs. */
export function networkJobResult(network:Network,x:number,y:number,target:number){
  const run=forward(network,x,y),prediction=Number(run.p>=.5);
  return {...run,prediction,correct:prediction===target,contributions:run.h.map((value,index)=>value*network.v[index])};
}

/** One shared bound for every hidden signal over x,y in [-1,1], independent of the chosen pair. */
export function networkHiddenSignalScale(network:Network){
  return network.linear?Math.max(1,...network.w.map((row,index)=>Math.abs(row[0])+Math.abs(row[1])+Math.abs(network.b[index]))):1;
}

export const NETWORK_ROUTE_STOPS=[0,.2,.43,.68,1] as const;
export function networkRoutePhase(progress:number){return progress>=1?4:progress>=.68?3:progress>=.43?2:progress>=.2?1:0;}
export function nextNetworkRouteStop(progress:number){return NETWORK_ROUTE_STOPS.find(stop=>stop>progress+.0001)??0;}
