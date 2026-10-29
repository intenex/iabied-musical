/**
 * The site's own address: the one place it's written. Everything that prints it reads it from here: the canonical
 * links and og:url (index.html, explore/index.html, kit/page.ts), the share heads, sitemap.xml and robots.txt made at
 * build (scripts/share-pages.ts), and the links What Now hands out (now/share.ts).
 *
 * Moving to everyonewilldie.com (docs/13-handoff.md, "Moving to everyonewilldie.com"): change SITE_ORIGIN_DEFAULT,
 * then build and deploy. One build can also be pointed elsewhere with the SITE_ORIGIN environment variable
 * (`SITE_ORIGIN=https://everyonewilldie.com bash scripts/build-vercel.sh`); vite.config.ts hands it to the app.
 * Keep the default on the address that works today until the new domain is live, or shared links break.
 */
export const SITE_ORIGIN_DEFAULT = 'https://iabied-musical.vercel.app';

/** set by vite.config.ts (`define`) in the app's bundle; absent when a Node script imports this file */
declare const __SITE_ORIGIN__: string | undefined;

const fromBuild = typeof __SITE_ORIGIN__ === 'string' ? __SITE_ORIGIN__ : '';
const fromEnv = typeof process !== 'undefined' ? (process.env?.SITE_ORIGIN ?? '') : '';

/** the site's origin, no trailing slash: https://iabied-musical.vercel.app */
export const SITE_ORIGIN: string = (fromBuild || fromEnv || SITE_ORIGIN_DEFAULT).trim().replace(/\/+$/, '');

/**
 * Addresses the site answered at before. Once SITE_ORIGIN moves off one of them, the deploy sends every path there
 * to the same path on SITE_ORIGIN with a permanent (308) redirect, so old links and shares keep working
 * (scripts/share-pages.ts writes the rule into the Vercel routes; it does nothing while SITE_ORIGIN is one of these).
 */
export const FORMER_ORIGINS = ['https://iabied-musical.vercel.app'];

/** an absolute address on the site: siteUrl('/song/ice-cream') */
export const siteUrl = (path = '/') => SITE_ORIGIN + (path.startsWith('/') ? path : `/${path}`);
