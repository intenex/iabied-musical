import { lipKeysOf } from '../../src/cinema/look/toy/lipsync.ts';
import type { SceneInfo } from '../../src/show/stage/look.ts';

// Small performance notes from listening to the recorded takes. In
// "pencil" the P used to last through the E. In "basement" the M
// arrived before the S. Keep the exact keys at both ends of each
// correction, so nothing downstream drifts. Values are pairs of
// original and revised frame numbers at 30 fps, including subframes.
// Only the phonetic keys move. The acoustic curves, original audio,
// word timing, camera and body acting remain on the recorded clock.
type Mark = readonly [number, number];
const retakes: readonly [string, string, Mark[], Mark[]?][] = [
  ['01', '651ca984a9e3ee72', [[279, 279], [283.7, 289.2], [285.9, 292.4], [290.9, 296.4], [300, 300]]], // Galvanic
  ['01', 'c08d632a4fc17247', [[1600, 1600], [1604.7, 1606.4], [1606.2, 1608.6], [1610, 1610], [1614, 1614]]], // If
  ['01', '96467a4c8e96a7e7', [[3210, 3210], [3216.2, 3216.2], [3223.6, 3219.8], [3225.5, 3221.8], [3233, 3233]]], // Felix
  ['01~why-quit', 'e13ed5904f6d0e9b', [[518, 518], [522.1, 521.5], [525.2, 526.4], [529.9, 528.9], [534, 534]]], // somebody
  ['01~why-quit', 'e13ed5904f6d0e9b', [[557, 557], [562.8, 568.5], [565.6, 571.7], [579, 579]]], // careful
  ['02', '99dced0d7c32c710', [[380, 380], [383.6, 383.6], [392.7, 385.95], [394.1, 388.6], [396.7, 391.6], [398.2, 393.3], [401.1, 398.4], [406, 406]]], // pencil
  ['02', 'b4b4fbb962d4ee27', [[542, 542], [549.1, 546.4], [555, 552.3], [564, 564]]], // 2015
  ['02', '6620c775b1d574b8', [[804, 804], [806.5, 805.78], [809.5, 807.4], [813.15, 809.9], [816.05, 812.09], [820, 820]]], // Maybe
  ['02', '2e7c5d329b221924', [[1610, 1610], [1616.8, 1615.8], [1620.77, 1618.37], [1622.51, 1620.49], [1624.8, 1624], [1627, 1627]]], // nobody
  ['03', '77e8b1b184bae502', [[171, 171], [175.4, 174.6], [178.5, 176.5], [179.8, 177.8], [183, 183]]], // something
  ['03', '881717980d241e34', [[540, 540], [543.7, 543.1], [546.8, 548.1], [551.5, 550.6], [556, 556]]], // somebody
  ['04', 'c733c6b80ad943f7', [[1299, 1299], [1302.5, 1303.2], [1305.1, 1306.9], [1306.8, 1307.5], [1310, 1310]]], // solves
  ['04~real-case', '4fade1381817e1db', [[214, 214], [221.5, 218.5], [224.1, 221.4], [228, 228]]], // found
  ['04~real-case', '4fade1381817e1db', [[259, 259], [270.2, 263.8], [271.6, 265.5], [274, 268.6], [275.3, 270.6], [277.7, 275.4], [282, 282]]], // broken
  ['04~real-case', 'f679c3d0ac0e04b0', [[680, 680], [686.7, 683.8], [688.7, 685.3], [695, 695]]], // nobody
  ['05', '3596a953e961d9f9', [[1109, 1109], [1112.24, 1112.86], [1115.1, 1115.92], [1116.06, 1116.6], [1119, 1119]]], // end up wanting
  ['05', 'ee2278338539a956', [[1952, 1952], [1953.5, 1953], [1960.2, 1956.6], [1962.4, 1961.6], [1964, 1964]]], // cream
  ['05', '555e5ca17824c237', [[291, 291], [294.1, 294.9], [297.4, 300.1], [306, 306]]], // bomb
  ['06', '2b995847c1dd726e', [[296, 296], [298.2, 300.7], [302.3, 302.5], [304.8, 305.5], [309.5, 312], [317, 317]]], // Primes
  // The M of "prime" originally overlapped the N and U of "number".
  // Each word needs its own clock to put the vowel back between seals.
  ['06', '86bfd3f569802891',
    [[821, 821], [823.2, 822.6], [826.5, 824.9], [830.7, 827.4], [832.5, 829.2], [840, 840]],
    [[821, 821], [828.3, 829.3], [828.5, 830], [831.4, 833.4], [833.1, 834.6], [840, 840]]],
  ['06', 'b4294db7b9a2d04a', [[1062, 1062], [1065.5, 1064.6], [1069.8, 1066.4], [1071.2, 1066.96], [1073.1, 1069.6], [1077, 1077]]], // numbers
  ['08~air-gap', '4a4f304a5be4ca25', [[157, 157], [164.4, 161.7], [166.4, 163.6], [172, 172]]], // nobody
  ['09', '719a3fc1c850e879', [[24, 24], [26.6, 26.3], [32.2, 28.4], [33.5, 29.7], [34.5, 32.3], [38, 38]]], // Something
  ['09', 'fe7096617141db20', [[416, 416], [421.2, 420.9], [426.3, 422.6], [428.3, 425.3], [434, 434]]], // superintelligence
  ['09', 'd07047dd56b58822', [[770, 770], [772.5, 774.4], [773.9, 777.5], [779.4, 781.6], [787, 787]]], // Different
  ['09', '62e97a3cfe295445', [[876, 876], [881.6, 885.6], [887.8, 889], [892, 892]]], // Live
  ['09~speed-limits', '09fcef6c1f7c714b', [[231, 231], [236, 237.15], [238.45, 239.59], [240.53, 242.62], [241.04, 243.62], [243.29, 245.33], [249, 249]]], // Maybe
  ['10', '17f81b759ca22e6a', [[1138, 1138], [1141.5, 1141.3], [1146.2, 1144.6], [1149, 1149]]], // up
  ['11', '690b8b1e93eac2c5', [[511, 511], [515, 520], [516.5, 521.9], [525, 525]]], // robot
  ['11', '5497feca3e0b386b', [[922, 922], [926.1, 929.1], [929.5, 931.5], [937, 937]]], // smarter
  ['11~balance', 'f5057c1c58412448', [[224, 224], [227.3, 230.2], [228.7, 232.1], [232.1, 236.3], [241, 241]]], // problem
  ['12', '2142f6d05b53bada',
    [[130, 130], [131.85, 131.1], [134.2, 132.35], [134.4, 132.55], [138.16, 134.45], [142, 142]],
    [[130, 130], [132.6, 134.1], [134.1, 135.35], [135.45, 136.5], [137.4, 137.8], [141, 141]]], // some of our
  ['13', 'b649b2e3545097b3', [[1246, 1246], [1250.14, 1248.47], [1254.5, 1249.4], [1257.8, 1251.79], [1262, 1262]]], // Maybe
  ['15', '309ca3ba6e7903c7', [[366, 366], [369.9, 371.3], [371.1, 374.9], [379, 379]]], // never
  ['15', '953ca59fe41115ad', [[1190, 1190], [1198.4, 1196], [1201.2, 1199.5], [1207, 1207]]], // alchemist
  ['15', '5c6437f29cf51358', [[648, 648], [652.05, 651.55], [656.31, 654.26], [658.33, 657.64], [662, 662]]], // better
  ['16', 'a34b10229bb924b0', [[830, 830], [836, 833.5], [839.5, 837.5], [845, 845]]], // Everyone
  ['16', '12eb7cc96a395795', [[1403, 1403], [1407, 1405.4], [1411.3, 1406.7], [1414.4, 1408.7], [1416.8, 1415], [1419, 1419]]], // Maybe
  ['16', '12eb7cc96a395795', [[1498, 1498], [1503, 1505.7], [1506.5, 1509], [1515, 1515]]], // argument
  ['16', 'cc78427325b5cb22', [[1649, 1649], [1654, 1658.1], [1657.1, 1661], [1662.2, 1664.6], [1670, 1670]]], // Nobody
  ['17', '186a62cf393b73f7', [[132, 132], [134.67, 134.9], [136.2, 138.01], [137.55, 139.3], [139.9, 141.54], [148, 148]]], // tomorrow
  ['17~china', '7148b26af10f5f69', [[217, 217], [221.7, 224.4], [224.2, 226.4], [230, 230]]], // rivals
  ['18', 'd67d418e1a0d9c75', [[1197, 1197], [1199.3, 1200.5], [1200.9, 1204.3], [1201.3, 1207.3], [1202.2, 1209.3], [1206.7, 1210.9], [1214, 1214]]], // basement
  ['18', '893514bfb9fed5c1', [[1277, 1277], [1281.8, 1279.9], [1285.8, 1284], [1290, 1290]]], // recipes
  ['18', '893514bfb9fed5c1', [[1519, 1519], [1523.4, 1527.3], [1529.1, 1530], [1534, 1534]]], // alternative
  ['19', '1d28eb1ad1c6196d', [[586, 586], [589.7, 591.4], [591.3, 593.3], [596, 596]]], // if
  ['19', 'defea2b499c0ce73', [[106, 106], [107.1, 106.95], [110.34, 108.35], [111.83, 108.93], [113.57, 110.54], [115.63, 115.02], [119, 119]]], // about
];

function clock(points: Mark[], seconds:number){
  const x=seconds*30;
  if(x<=points[0][0]||x>=points.at(-1)![0])return seconds;
  const i=points.findIndex(p=>p[0]>=x);
  const [a,u]=points[i-1], [b,v]=points[i];
  return (u+(v-u)*(x-a)/(b-a))/30;
}

// The rehearsal caches its phonetic keys by scene object. Use a
// private scene for the film and for its check, leaving the player's
// regular character rig and all other users of the timing alone.
export function spokenScene(source:SceneInfo){
  const scene={...source};
  for(const [book,clip,points,second] of retakes){
    const {id,side}=source.timing;
    if(id+(side?'~'+side:'')!=='book-'+book)continue;
    const line=source.timing.lines.find(l=>l.clip==='show/voice/'+clip+'.mp3');
    // A replacement recording gets a new clip ID and its own natural timing.
    if(!line||line.t0*30>points.at(-1)![0]||line.t1*30<points[0][0])continue;
    for(const marks of second?[points,second]:[points]){
      if(marks.some(([a,b],i)=>i>0&&(a<=marks[i-1][0]||b<=marks[i-1][1])))
        throw Error('Out-of-order lip keys in '+book+' '+clip);
    }
    const track=lipKeysOf(scene,line.speaker);
    const groups=new Map(track.lips.filter(k=>k.jk).map(k=>[k.jk,k.wd]));
    function curve(word?:number){
      const after=second&&word!==undefined&&track.words[word].t0*30>points[0][0];
      return (t:number)=>clock(after?second!:points,t);
    }
    for(const k of track.jaw){
      const time=curve(groups.get(k));
      k.t0=time(k.t0); k.tn=time(k.tn); k.te=time(k.te); k.t1=time(k.t1);
    }
    for(const k of track.lips){
      const time=curve(k.wd);
      k.t0=time(k.t0); k.t1=time(k.t1);
      for(const prop of ['vt','snd','riseFrom','holdTo','alvFrom','alvAt'] as const){
        const t=k[prop];
        if(t!==undefined)k[prop]=time(t);
      }
    }
  }
  return scene;
}
