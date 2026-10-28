/** A song's hook as a pull-quote: without the stage directions in brackets. (Plain TS, so the build's share
 * cards, scripts/og-cards.ts, can use it too.) */
export const hookLine = (hook: string) => hook.replace(/\s*\([^)]*\)/g, '').replace(/\s+([.,!?])/g, '$1').trim();
