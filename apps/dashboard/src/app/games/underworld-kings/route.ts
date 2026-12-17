import html from './underworld-kings-html';

// The Underworld Kings page, served as is; underworldkings.donkeyideas.com serves it too (next.config.js).
// /privacy, /support and /terms serve the same page, which opens that section.
export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
