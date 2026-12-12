import html from './boom-battalion-html';

// The Boom Battalion page, served as is. /privacy, /support and /terms serve the same page, which opens that section.
export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
