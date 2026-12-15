import { NextRequest, NextResponse } from 'next/server';
import { hqOwner, denied } from '@/lib/hq/auth';
import { fetchSearchConsoleData } from '@/lib/google-search-console';

export const dynamic = 'force-dynamic';

// GET /api/hq/growth/search?range=7|30 — Search Console totals for donkeyideas.com,
// for the Growth strip. Only the search numbers: none of the page audits that
// /api/seo-geo runs, so it is quick.
export async function GET(request: NextRequest) {
  const user = await hqOwner(request);
  if (!user) return denied();
  const range = request.nextUrl.searchParams.get('range') === '7' ? '7d' : '30d';
  try {
    const data = await fetchSearchConsoleData(range);
    return NextResponse.json({ ok: true, range, overview: data.overview });
  } catch (e: any) {
    return NextResponse.json({ ok: false, range, error: String(e?.message || e).slice(0, 200) });
  }
}
