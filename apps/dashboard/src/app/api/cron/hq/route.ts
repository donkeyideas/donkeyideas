import { NextRequest, NextResponse } from 'next/server';
import { cronOwner } from '@/lib/hq/auth';
import { runHq } from '@/lib/hq/run';
import type { RunKind } from '@/lib/hq/types';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

// GET /api/cron/hq?kind=morning|refresh — scheduled HQ runs (vercel.json).
// Auth: Vercel sends "Authorization: Bearer <CRON_SECRET>".
// The Sunday morning run is the weekly deep dive on the stronger model.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
  }
  const asked = new URL(request.url).searchParams.get('kind') || 'morning';
  const sunday = new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long' }) === 'Sunday';
  const kind: RunKind = asked === 'refresh' ? 'refresh' : sunday ? 'weekly' : 'morning';
  const owner = await cronOwner();
  if (!owner) return NextResponse.json({ error: { message: 'Owner user not found' } }, { status: 404 });
  try {
    const r = await runHq({ userId: owner.id, ownerEmail: owner.email, kind, email: kind !== 'refresh' });
    return NextResponse.json({ ok: true, kind, date: r.date, headline: r.headline, ai: r.run.ai, cost: r.run.cost });
  } catch (e: any) {
    console.error('HQ cron failed:', e);
    return NextResponse.json({ error: { message: e?.message || 'HQ run failed' } }, { status: 500 });
  }
}
