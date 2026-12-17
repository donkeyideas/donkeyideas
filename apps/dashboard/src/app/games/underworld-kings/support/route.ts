import html from '../underworld-kings-html';

// Underworld Kings' support: the same page; its script opens the support section from the address.
export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
