import { testClueVerdict, type TestClue, type TestSpecimen } from './test-clue-model.ts';
import './test-sorting-scene.css';

const STAMP_STAR = 'm0-12 3.6 7.8 8.4 1.2-6.6 6 1.8 9-7.2-4.2-7.2 4.2 1.8-9-6.6-6 8.4-1.2Z';

function Stamp({ star }: { star: boolean }) {
  return star ? <path d={STAMP_STAR}/> : <circle r="10"/>;
}

function Parcel({ current, id }: { current: TestSpecimen; id: string }) {
  return <g className="tss-parcel">
    <ellipse cx="5" cy="33" rx="39" ry="7" fill="#070a13" opacity=".45"/>
    <path d="M-31-25-18-38H43L30-25Z" fill={current.gold ? '#e7bd7b' : '#b3c0d8'} stroke="#ecdfbd" strokeOpacity=".4"/>
    <path d="m30-25 13-13v53L30 28Z" fill={current.gold ? '#8d6438' : '#536587'} stroke="#d7d5ba" strokeOpacity=".3"/>
    <rect x="-31" y="-25" width="61" height="53" rx="2" fill={`url(#${id}-wrapper)`} stroke={current.gold ? '#ebc795' : '#bdcae2'}/>
    <path d="M-4-25h9v53h-9Z" fill="#f1dfb1" opacity=".35"/>
    <path d="m-4-25 13-13h9L5-25" fill="#eee0bd" opacity=".45"/>
    <path d="M-26 20h12m-12-4h8" stroke="#191d27" opacity=".4" strokeWidth="1.4"/>
    <g transform="translate(1 0)">
      <rect x="-17" y="-16" width="34" height="34" rx="3" fill="#f2e8cf" stroke="#fff3d5"/>
      <g fill="#21252f" transform="scale(.9)"><Stamp star={current.star}/></g>
    </g>
  </g>;
}

interface TestSortingSceneProps {
  id: string;
  current: TestSpecimen;
  previous: TestSpecimen | null;
  changedClue: TestClue | null;
  sequence: number;
  progress: number;
  moving: boolean;
  running: boolean;
  replay: boolean;
}

/** Two views of the same test parcel; shelf positions come only from the authored rules. */
export function TestSortingScene({ id, current, previous, changedClue, sequence, progress, moving, running, replay }: TestSortingSceneProps) {
  return <div className="tcp-parcel-scene" data-running={running}>
    <div className="tss-caption"><span aria-hidden="true">↳</span> The same parcel goes through each sorter.</div>
    {(['shape', 'color'] as const).map(rule => {
      const verdict = testClueVerdict(current, rule);
      const accept = verdict === 'Accept';
      const wasAccepted = previous ? testClueVerdict(previous, rule) === 'Accept' : accept;
      const fromX = replay ? 80 : wasAccepted ? 254 : 422;
      const toX = accept ? 254 : 422;
      const laneMoving = moving && (replay || changedClue === rule);
      const laneId = `${id}-${rule}`;
      const eased = progress * progress * (3 - 2 * progress);
      const parcelX = laneMoving ? fromX + (toX - fromX) * eased : toX;
      const parcelY = laneMoving ? 100 - Math.sin(Math.PI * eased) * 39 : 100;
      return <section className="tss-station" key={rule} aria-label={`${rule === 'shape' ? 'Shape' : 'Color'} sorter. ${rule === 'shape' ? 'Stars go to Accept; circles go to Reject.' : 'Gold wrappers go to Accept; teal wrappers go to Reject.'} Current parcel: ${verdict}.`}>
        <div className="tss-station-title"><div><strong>{rule === 'shape' ? 'Shape sorter' : 'Color sorter'}</strong><span>{rule === 'shape' ? 'Star → Accept · Circle → Reject' : 'Gold → Accept · Teal → Reject'}</span></div><span className="tss-now" data-accept={accept}>{verdict}</span></div>
        <svg className="tss-workbench" viewBox="0 0 500 183" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={`${laneId}-wrapper`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={current.gold ? '#d7a867' : '#9daecd'}/><stop offset="1" stopColor={current.gold ? '#ba8850' : '#6c80a6'}/></linearGradient>
            <linearGradient id={`${laneId}-machine`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#43516d"/><stop offset="1" stopColor="#181c26"/></linearGradient>
            <linearGradient id={`${laneId}-shelf`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#5d716e"/><stop offset="1" stopColor="#353e4d"/></linearGradient>
          </defs>
          <path d="m16 142 18-13h443l12 13-13 16H26Z" fill="#131821" stroke="#626d80" strokeOpacity=".4"/>
          <path d="M26 158h450v7H26Z" fill="#0e131c"/>
          <path d="M44 165v11m415-11v11" stroke="#707c91" strokeWidth="5"/>
          <path d="M147 96h40m-8-7 9 7-9 7" fill="none" stroke="#94aaa9" strokeWidth="2" strokeLinecap="round"/>
          <g className="tss-machine">
            <path d="m24 49 13-14h96l-12 14Z" fill="#5a657b" stroke="#a1a9b6" strokeOpacity=".5"/>
            <path d="m121 49 12-14v91l-12 13Z" fill="#161b24"/>
            <rect x="24" y="49" width="97" height="90" rx="7" fill={`url(#${laneId}-machine)`} stroke="#7d8ca7"/>
            <rect x="36" y="60" width="73" height="49" rx="5" fill="#10141d" stroke="#6e7a91"/>
            <g transform="translate(72 84)">{rule === 'shape' ? <g fill="#e1e4d7"><Stamp star={current.star}/></g> : <rect x="-17" y="-13" width="34" height="26" rx="3" fill={current.gold ? '#dbad6d' : '#a6b7d7'} stroke="#e6e1c5" strokeOpacity=".7"/>}</g>
            <path d="M37 118h50m-50 6h34" stroke="#8a97ae" strokeWidth="2" opacity=".65"/>
            <circle cx="103" cy="122" r="3" fill="#bbc6da"/>
          </g>
          <text className="tss-machine-label" x="73" y="24" textAnchor="middle">{rule === 'shape' ? 'STAMP ONLY' : 'WRAPPER ONLY'}</text>
          {[{ x: 254, accepts: true, label: 'Accept' }, { x: 422, accepts: false, label: 'Reject' }].map(shelf => <g key={shelf.label} className="tss-shelf" data-selected={accept === shelf.accepts} data-accept={shelf.accepts}>
            <path d={`M${shelf.x - 55} 130l10-9h101l-10 9Z`} fill={`url(#${laneId}-shelf)`} stroke="#b1c0b0" strokeOpacity=".35"/>
            <path className="tss-shelf-edge" d={`M${shelf.x - 55} 130h101v12h-101Z`} strokeWidth="1"/>
            <text x={shelf.x - 4} y="165" textAnchor="middle">{shelf.accepts ? '✓' : '×'} {shelf.label}</text>
          </g>)}
          <g key={`${rule}-${sequence}`} className="tss-parcel-journey" data-moving={laneMoving} transform={`translate(${parcelX} ${parcelY})`}><Parcel current={current} id={laneId}/></g>
        </svg>
      </section>;
    })}
  </div>;
}
