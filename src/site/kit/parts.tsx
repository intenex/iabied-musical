import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

/** The night sky behind a page. Set --dawn (0..1) on an ancestor to move it from midnight to sunrise. */
export function Sky({ className = '' }: { className?: string }) {
  return (
    <div className={`k-sky ${className}`.trim()} aria-hidden="true">
      <div className="k-stars" />
      <div className="k-horizon" />
    </div>
  );
}

export const PlayIcon = ({ size = 16 }: { size?: number }) => (
  <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true"><path d="M5 3.5v13l11-6.5z" fill="currentColor" /></svg>
);

type Look = 'primary' | 'ghost';
const cls = (look: Look, small?: boolean, extra?: string) => ['k-btn', `k-btn-${look}`, small && 'k-btn-small', extra].filter(Boolean).join(' ');

/** The homepage's pill button, as a <button>. */
export function Button({ look = 'primary', small, className, children, ...rest }: { look?: Look; small?: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cls(look, small, className)} {...rest}>{children}</button>;
}

/** The homepage's pill button, as a link. */
export function ButtonLink({ look = 'primary', small, className, children, ...rest }: { look?: Look; small?: boolean; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a className={cls(look, small, className)} {...rest}>{children}</a>;
}
