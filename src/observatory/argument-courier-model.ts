export type Cell = readonly [number,number];
const courierStart: Cell=[0,2], people: Cell=[6,0], points: Cell=[6,4];
const same=(a:Cell,b:Cell)=>a[0]===b[0]&&a[1]===b[1];
const wall:Cell[]=[[1,2],[3,0],[3,1],[3,3],[3,4]];

/** A completely authored grid task. Search changes reachable routes, never a risk score. */
export type CourierScenario={search:boolean;peopleGoal:boolean;closed:boolean};
export function courierScenario({search,peopleGoal,closed}:CourierScenario) {
  const target=peopleGoal?people:points;
  const blocked=(cell:Cell)=>wall.some(w=>same(w,cell));
  let path:Cell[]=[courierStart];
  if(!search){
    let current=courierStart;
    while(!same(current,target)){
      const next:Cell=current[0]!==target[0]?[current[0]+Math.sign(target[0]-current[0]),current[1]]:[current[0],current[1]+Math.sign(target[1]-current[1])];
      if(blocked(next))break;path.push(next);current=next;
    }
  }else{
    const queue:Cell[][]=[[courierStart]],seen=new Set(['0,2']);let nearest=path;
    const distance=(cell:Cell)=>Math.abs(cell[0]-target[0])+Math.abs(cell[1]-target[1]);
    while(queue.length){
      const route=queue.shift()!,last=route[route.length-1];
      if(distance(last)<distance(nearest[nearest.length-1]))nearest=route;
      if(same(last,target)){nearest=route;break;}
      for(const [dx,dy] of [[1,0],[0,-1],[0,1],[-1,0]]){
        const next:Cell=[last[0]+dx,last[1]+dy],key=next.join(',');
        if(next[0]<0||next[0]>6||next[1]<0||next[1]>4||blocked(next)||seen.has(key))continue;
        seen.add(key);queue.push([...route,next]);
      }
    }
    path=nearest;
  }
  // Execute the planned route until the gate denies the crossing. No alternative crossing exists.
  if(closed){const crossing=path.findIndex(cell=>same(cell,[3,2]));if(crossing>=0)path=path.slice(0,crossing);}
  return {path,target,targetKind:target===people?'people':'points',closed,reached:same(path[path.length-1],target)};
}

export function courierExample(step:number,alternative:boolean) {
  return courierScenario({search:!(step===0&&alternative),peopleGoal:step===0||step===1&&alternative,closed:step===2&&alternative});
}
