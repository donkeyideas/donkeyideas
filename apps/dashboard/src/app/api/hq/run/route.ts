import { NextRequest, NextResponse } from 'next/server';
import { hqOwner, denied } from '@/lib/hq/auth';
import { runHq } from '@/lib/hq/run';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

// POST /api/hq/run — run the agent now. Body: { email?: boolean }
export async function POST(request: NextRequest) {
  const user = await hqOwner(request);
  if (!user) return denied();
  const body = await request.json().catch(() => ({}));
  try {
    const report = await runHq({ userId: user.id, ownerEmail: user.email, kind: 'manual', email: body?.email === true });
    return NextResponse.json({ report });
  } catch (e: any) {
    console.error('HQ run failed:', e);
    return NextResponse.json({ error: { message: e?.message || 'Run failed' } }, { status: 500 });
  }
}
