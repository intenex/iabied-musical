/** A quiet stage where an instrument will stand while its code arrives (no status line; see RoomSkeleton). */
export function DemoSkeleton({ small = false }: { small?: boolean }) {
  return <div className={`bs-demo-skeleton${small ? ' is-small' : ''}`} aria-hidden="true"><i className="bs-skel-light" /></div>;
}
