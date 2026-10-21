import { useId } from 'react';
import type { Section } from './routing.ts';
import './room-atmosphere.css';

/** Architectural light only. Every scientific mark remains in its room. */
export function RoomAtmosphere({ room }: { room: Section }) {
  const id = useId().replace(/:/g, '');
  const family = room === 'court' || room === 'objections' ? 'violet'
    : room === 'wish' || room === 'treaty' || room === 'future' || room === 'deployment' ? 'warm'
    : room === 'map' || room === 'research' ? 'prism' : 'ice';
  return <div className={`ob-atmosphere ob-atmosphere-${family}`} aria-hidden="true" key={room}>
    <div className="ob-atmosphere-datum"><i /><i /><i /></div>
    <svg className="ob-atmosphere-crystal" viewBox="0 0 900 660" fill="none">
      <defs>
        <radialGradient id="ob-node-glass" cx=".28" cy=".16" r=".95"><stop stopColor="#786386"/><stop offset=".22" stopColor="#30223e"/><stop offset=".54" stopColor="#0b0713"/><stop offset=".82" stopColor="#08060d"/><stop offset=".94" stopColor="#41304f"/><stop offset="1" stopColor="#15101e"/></radialGradient>
        <linearGradient id="ob-node-edge" x2=".75" y2="1"><stop stopColor="#f9eaff"/><stop offset=".22" stopColor="#8f759e"/><stop offset=".46" stopColor="#30203e"/><stop offset=".72" stopColor="#c5a7dc"/><stop offset="1" stopColor="#54405f"/></linearGradient>
        <radialGradient id="ob-node-halo" cx=".38" cy=".2" r=".85"><stop stopColor="#d4bbf1" stopOpacity=".12"/><stop offset=".65" stopColor="#b597cd" stopOpacity=".025"/><stop offset="1" stopColor="#b597cd" stopOpacity=".1"/></radialGradient>
        <radialGradient id="ob-node-selected" cx=".3" cy=".16" r=".98"><stop stopColor="#fffaff"/><stop offset=".2" stopColor="#efe3fc"/><stop offset=".55" stopColor="#b3a3ca"/><stop offset=".8" stopColor="#dfc9f5"/><stop offset="1" stopColor="#9983b3"/></radialGradient>
        <linearGradient id={`${id}-silver`} x1="220" y1="20" x2="680" y2="620" gradientUnits="userSpaceOnUse"><stop stopColor="#f8fbff" stopOpacity=".5"/><stop offset=".22" stopColor="#c7d0eb" stopOpacity=".08"/><stop offset=".52" stopColor="#b8a9ff" stopOpacity=".22"/><stop offset=".54" stopColor="#fff" stopOpacity=".55"/><stop offset=".57" stopColor="#7991c7" stopOpacity=".05"/><stop offset="1" stopColor="#a7e8ff" stopOpacity=".18"/></linearGradient>
        <linearGradient id={`${id}-glass`} x1="300" y1="90" x2="650" y2="480" gradientUnits="userSpaceOnUse"><stop stopColor="#d4d8fa" stopOpacity=".11"/><stop offset=".45" stopColor="#9385e1" stopOpacity=".02"/><stop offset="1" stopColor="#b8ddfa" stopOpacity=".12"/></linearGradient>
        <linearGradient id={`${id}-ray`}><stop stopColor="#b8e6ff" stopOpacity="0"/><stop offset=".6" stopColor="#b8e6ff" stopOpacity=".4"/><stop offset="1" stopColor="#c8b8ff" stopOpacity="0"/></linearGradient>
      </defs>
      <path d="M90 530 410 100 770 380 452 630Z" fill={`url(#${id}-glass)`} stroke={`url(#${id}-silver)`}/>
      <path d="m410 100 44-56 358 279-42 57m42-57L493 575l-41 55M90 530l43-55 321-431M133 475l360 100" stroke={`url(#${id}-silver)`}/>
      <path d="m302 420 149-201 174 135-151 201Z" stroke={`url(#${id}-silver)`} strokeWidth="2"/>
      <path d="m316 414 139-181 153 122-136 181Z" stroke="#d5e1ff" strokeOpacity=".13"/>
      <path d="M0 394 900 394M0 404 900 404" stroke={`url(#${id}-ray)`}/>
      {[0, 1, 2, 3, 4, 5].map(index => <path key={index} d={`M${117 + index * 19} ${494 - index * 25}l360 100`} stroke={`url(#${id}-silver)`} strokeOpacity={.15 + index * .025}/>) }
      <circle cx="454" cy="396" r="195" stroke="#cedcff" strokeOpacity=".1" strokeDasharray="1 12"/>
      <path d="M442 396h24m-12-12v24" stroke="#e4ecff" strokeOpacity=".5"/>
    </svg>
    <div className="ob-atmosphere-horizon" />
  </div>;
}
