/** The song page's small glyphs, drawn to sit beside Inter Tight at 14–16 px. */
const svg = (size: number, children: React.ReactNode) => (
  <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" focusable="false">{children}</svg>
);

export const Play = ({ size = 16 }: { size?: number }) => svg(size, <path d="M5.5 3.6v12.8l10.6-6.4z" fill="currentColor" />);
export const Pause = ({ size = 16 }: { size?: number }) => svg(size, <path d="M5 3.5h3.4v13H5zm6.6 0H15v13h-3.4z" fill="currentColor" />);
export const Enlarge = ({ size = 16 }: { size?: number }) =>
  svg(size, <path d="M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />);
export const Shrink = ({ size = 16 }: { size?: number }) =>
  svg(size, <path d="M8 3v5H3M17 8h-5V3M12 17v-5h5M3 12h5v5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />);
export const ArrowLeft = ({ size = 14 }: { size?: number }) =>
  svg(size, <path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />);
export const ArrowRight = ({ size = 14 }: { size?: number }) =>
  svg(size, <path d="m7.5 4 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />);
export const Up = ({ size = 14 }: { size?: number }) =>
  svg(size, <path d="m4 12.5 6-6 6 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />);
export const Close = ({ size = 14 }: { size?: number }) =>
  svg(size, <path d="m5 5 10 10M15 5 5 15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />);
export const Out = ({ size = 12 }: { size?: number }) =>
  svg(size, <path d="M7 4h9v9M16 4 4.5 15.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />);
