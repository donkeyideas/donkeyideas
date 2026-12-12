import html from '../boom-battalion-html';

// Boom Battalion's terms: the same page; its script opens the terms section from the address.
export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
