import { NextRequest, NextResponse } from 'next/server';
import { hqOwner, denied } from '@/lib/hq/auth';
import { checkConnections } from '@/lib/hq/connections';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// GET /api/hq/connections — test every project's database right now.
// Returns setting names and results only, never connection strings or keys.
export async function GET(request: NextRequest) {
  const user = await hqOwner(request);
  if (!user) return denied();
  return NextResponse.json({ checkedAt: new Date().toISOString(), checks: await checkConnections() });
}
