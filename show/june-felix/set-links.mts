// Details to inspect alongside the film. Numbers are editorial shots,
// starting at 1, in both cameras. Hold a choice across reverse angles.
type Light='lamplight'|'night'|'morning';
type Note={shot:number,title:string,room:string,light:Light,pose:number,street:string,frame?:number};
function at(shot:number,title:string,room:string,light:Light='lamplight',pose=0,
            street=light==='morning'?'13':'05'):Note{
  return {shot,title,room,light,pose,street};
}
function on(frame:number,cue:Note):Note{return {...cue,frame}}

// The offer insert splits the old fifth shot at frame 339. Older local
// screenings still have a single angle there. Keep the box and glass
// attached to their own cuts when refreshing either edition.
function prologue(starts?:number[]):Note[]{
  const insert=starts?.[5]===339;
  const offset=insert?1:0;
  return [
    at(1,'Office box','01'),at(2,'Reading lamp','06'),
    at(3,'Office box','01'),at(5,'Offer letter','01'),
    ...(insert?[
      at(6,'Reverse of the offer','01','lamplight',1),
      at(8,'Offer letter','01'),at(9,'Reverse of the offer','01','lamplight',1)
    ]:[]),
    at(9+offset,'Office box','08','lamplight',1),at(18+offset,'Maple table','01'),
    at(24+offset,'Ice water','01'),
    on(2781,at(24+offset,'Ice water','01','lamplight',1)),
    on(2909,at(26+offset,'Ice water','01')),
    at(28+offset,'Coral mug','03')
  ];
}

// The letter changes sides in the middle of a shot. Match the visible
// face and the nearest photographed bend when stepping through a turn.
const notes:Record<string,Note[]>={
  '00':[
    at(1,'Overture','08','lamplight',1),on(169,at(1,'Overture','08')),
    on(222,at(1,'Overture','08','lamplight',2))
  ],
  '02':[at(1,'Laptop','01'),at(3,'Phone','06'),at(4,'Laptop','01')],
  // Follow the nearest of the three photographed states. Pressure is
  // transient. The missing corner survives the cut and the question.
  '03':[
    at(1,'Sandwich','02'),at(8,'Sandwich','03'),
    on(691,at(8,'Sandwich','03','lamplight',2)),
    on(702,at(8,'Sandwich','03','lamplight',1))
  ],
  '04':[at(1,'Pendant','08'),at(2,'Laptop','01'),at(6,'Sandwich','01','lamplight',1)],
  '05':[
    at(1,'Teaspoon','12'),on(4,at(1,'Teaspoon','12','lamplight',1)),
    at(2,'Vanilla','12'),at(4,'Teaspoon','02','lamplight',1),
    on(690,at(5,'Teaspoon','02')),on(725,at(5,'Teaspoon','02','lamplight',1)),
    at(6,'Vanilla','03','lamplight',1)
  ],
  '06':[at(1,'Coral mug','03'),at(4,'School bag','12'),at(5,'Coral mug','03')],
  '07':[at(1,'Maple table','01'),at(6,'Vanilla','01','lamplight',2)],
  '08':[at(1,'Teal mug','02'),at(6,'Whistling kettle','02'),at(10,'Ficus','11')],
  '09':[at(1,'Laptop','01'),at(6,'Teaspoon','01','lamplight',1)],
  '09b':[at(1,'Teaspoon','04','lamplight',1)],
  '10':[
    at(1,'School bag','04'),at(11,'Pendant','08'),
    {...at(14,'Pendant','08','night',1),frame:1343},
    at(19,'Laptop','01','night')
  ],
  '11':[at(1,'Laptop','01','night'),at(10,'Phone','09','night',1)],
  '12':[at(1,'Phone','09','night',2),at(3,'Laptop','01','night')],
  '13':[
    at(1,'Pendant','08','night',1),{...at(2,'Pendant','08'),frame:124},
    at(6,'Laptop','01'),at(8,'School bag','04'),at(14,'Ice water','01'),
    on(1842,at(15,'Ice water','01','lamplight',1)),on(2005,at(17,'Ice water','01'))
  ],
  '14':[at(1,'Whistling kettle','02'),at(10,'Whistling kettle','10')],
  '15':[at(1,'Whistling kettle','10','lamplight',1),at(6,'Coral mug','01')],
  '16':[at(1,'Teal mug','10','lamplight',2),at(3,'Laptop','01')],
  '17':[
    at(1,'Laptop','09'),at(11,'Offer letter','13'),
    at(12,'Reverse of the offer','13','lamplight',1),
    on(1092,at(12,'Offer letter','13','lamplight',1)),on(1111,at(12,'Offer letter','13')),
    at(13,'Reverse of the offer','13','lamplight',1)
  ],
  '18':[at(1,'Swift','13','morning',1),at(7,'Swift','03','morning',2)],
  '19':[
    at(1,'Offer letter','01','morning'),
    on(13,at(1,'Reverse of the offer','01','morning',1)),on(23,at(1,'Offer letter','01','morning')),
    at(2,'Reverse of the offer','01','morning',1),at(6,'Offer letter','01','morning'),
    at(7,'Reverse of the offer','01','morning',1),at(8,'Offer letter','01','morning'),
    at(10,'Reverse of the offer','01','morning',1),
    on(1085,at(10,'Offer letter','01','morning',1)),
    on(1095,at(11,'Reverse of the offer','01','morning')),
    on(1101,at(11,'Reverse of the offer','01','morning',1)),
    at(17,'School bag','05','morning',0,'05'),at(18,'Maple table','08','morning')
  ],
  '01~why-quit':[at(1,'Office box','01')],
  '03~look-inside':[at(1,'Sandwich','03','lamplight',1)],
  '04~real-case':[at(1,'Laptop','01')],
  '05~retrain':[at(1,'Vanilla','02','lamplight',1)],
  '06~learn-values':[at(1,'Coral mug','03')],
  '07~a-little-care':[at(1,'Maple table','01')],
  '08~air-gap':[at(1,'Whistling kettle','02')],
  '09~speed-limits':[at(1,'Laptop','01')],
  '11~balance':[at(1,'Laptop','01','night')],
  '13~ai-checks-ai':[at(1,'Ice water','01')],
  '14~warning':[at(1,'Whistling kettle','10')],
  '15~the-cures':[at(1,'Coral mug','01')],
  '16~the-number':[at(1,'Teal mug','01','lamplight',2)],
  '17~china':[at(1,'Offer letter','09')],
  '18~enforce':[at(1,'Swift','03','morning')],
  '20':[
    at(1,'School bag','04','morning',0,'01'),at(2,'School bag','05','morning',0,'05'),
    at(3,'Ficus','03','morning',0,'08'),at(4,'Pendant','01','morning',0,'02'),
    at(5,'School bag','05','morning',0,'05'),at(6,'Reading lamp','06','morning',0,'02'),
    at(7,'Swift','13','morning',2,'11')
  ],
  home:[
    at(1,'Settee and throw','06'),at(2,'Record cabinet','07'),at(3,'School bag','05'),
    at(4,'Pendant','08'),{...at(4,'Pendant','08','night',1),frame:445},
    at(5,'Reading lamp','12','night',1),at(6,'Ficus','03','night'),
    at(7,'Swift','13','morning'),at(8,'Walnut chair','01','morning')
  ],
  june:[at(1,'Pendant','03')],felix:[at(1,'Teal mug','01')],
  okafor:[at(1,'Reading lamp','04')],ada:[at(1,'School bag','05','morning',0,'05')]
};

// Convert to film frames once, before either offline player opens.
// A partial render can have a movie but no camera records yet.
export function setLinks(id:string,starts?:number[]){
  const highlights=id==='01'?prologue(starts):notes[id]??[];
  return highlights.flatMap(({shot,frame,title,room,pose,light,street})=>{
    const start=starts?.[shot-1]??(shot===1?0:undefined);
    if(start===undefined)return [];
    const end=starts?.[shot];
    if(frame!==undefined&&(frame<start||end!==undefined&&frame>=end))
      throw Error('The gallery cue moved out of shot '+shot+' in '+id);
    const prop=title.toLowerCase().replaceAll(' ','-')+(pose?'/'+pose:'');
    return [{from:frame??start,title,prop,room:room+'/'+light,outside:street+'/dawn'}];
  });
}
