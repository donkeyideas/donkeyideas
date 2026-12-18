import html from '../boom-battalion-html';

// Boom Battalion's delete-your-data page (Google Play's data deletion link): the same page; its script opens that section.
export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
