import { memo, useId } from 'react';

// An authored light sculpture, deliberately outside every scientific plot.
// Static vector geometry: no animation loop, network request, canvas or GPU context.
const TAU = Math.PI * 2;
function project(u: number, v: number) {
  const twist = v + .65 * Math.sin(u * 3);
  const radius = 142 + 44 * Math.cos(twist);
  const x = radius * Math.cos(u), y = radius * Math.sin(u), z = 44 * Math.sin(twist);
  const tilted = y * .49 - z * .87;
  return [260 + x * .94 - tilted * .34, 218 + x * .34 + tilted * .94];
}
const filaments = Array.from({ length: 42 }, (_, strand) => {
  const points = Array.from({ length: 145 }, (_, i) => project(i / 144 * TAU, strand / 42 * TAU));
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
});
const ribs = Array.from({ length: 48 }, (_, strand) => Array.from({ length: 33 }, (_, i) => project(strand / 48 * TAU, i / 32 * TAU)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' '));

export const LuminousField = memo(function LuminousField({ className = '' }: { className?: string }) {
  const id = `light-field-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return <svg className={`ob-light-sculpture ${className}`} viewBox="0 0 520 440" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-spectrum`} x1="0" y1="0" x2="1" y2=".8"><stop stopColor="#8efff3"/><stop offset=".3" stopColor="#74caff"/><stop offset=".63" stopColor="#a89aff"/><stop offset=".85" stopColor="#f4c8a1"/><stop offset="1" stopColor="#faffef"/></linearGradient>
      <radialGradient id={`${id}-haze`}><stop stopColor="#7d78f0" stopOpacity=".18"/><stop offset=".55" stopColor="#4ecbdf" stopOpacity=".07"/><stop offset="1" stopColor="#77c7ff" stopOpacity="0"/></radialGradient>
      <radialGradient id={`${id}-core`}><stop stopColor="#e4faff" stopOpacity=".8"/><stop offset=".1" stopColor="#b0d7ff" stopOpacity=".3"/><stop offset="1" stopColor="#85bdff" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="260" cy="219" rx="258" ry="205" fill={`url(#${id}-haze)`}/>
    <g fill="none" stroke={`url(#${id}-spectrum)`}>
      {filaments.map((d, i) => <path key={i} d={d} strokeWidth={i % 7 === 0 ? 1.15 : .65} opacity={i % 7 === 0 ? .7 : .27}/>) }
      {ribs.map((d, i) => <path key={i} d={d} strokeWidth=".5" opacity=".16"/>)}
      <ellipse cx="260" cy="218" rx="226" ry="116" transform="rotate(20 260 218)" strokeWidth=".55" opacity=".45"/>
      <ellipse cx="260" cy="218" rx="238" ry="128" transform="rotate(20 260 218)" strokeWidth=".4" strokeDasharray="1 7" opacity=".6"/>
    </g>
    <circle cx="260" cy="218" r="48" fill={`url(#${id}-core)`}/>
    <path d="M250 218h20m-10-10v20" stroke="#daefff" strokeWidth=".8" opacity=".65"/>
    {Array.from({length: 12}, (_, i) => { const [x,y] = project(i / 12 * TAU, .7); return <g key={i}><circle cx={x} cy={y} r="4" fill="#a1cfff" opacity=".1"/><circle cx={x} cy={y} r="1.25" fill="#d7eeff" opacity=".85"/></g>; })}
  </svg>;
});
