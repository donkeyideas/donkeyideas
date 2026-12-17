import html from '../underworld-kings-html';

// Underworld Kings' privacy: the same page; its script opens the privacy section from the address.
export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
