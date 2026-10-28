import { useEffect, useState } from 'react';
import { SKELETON, nameAt } from './copy/backstage.ts';
import type { Route } from './routing.ts';

/**
 * What a room shows while its code arrives: its name set large and a quiet stage where the exhibit will
 * stand, never a bare status line. Screen readers hear "Opening <name>…". After four seconds a plain line
 * says it's still coming (a slow connection), still inside the design.
 */
export function RoomSkeleton({ route }: { route: Route }) {
  const name = nameAt(route.section, route.id);
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 4000); return () => clearTimeout(t); }, []);
  return <div className="bs-skeleton" aria-busy="true">
    <p className="k-sr" role="status">{SKELETON.status(name)}</p>
    <div className="bs-skel-title" aria-hidden="true">{name}</div>
    <div className="bs-skel-lines" aria-hidden="true"><i /><i /><i /></div>
    <div className="bs-skel-stage" aria-hidden="true"><i className="bs-skel-light" /></div>
    {slow && <p className="bs-skel-slow">{SKELETON.slow}</p>}
  </div>;
}
