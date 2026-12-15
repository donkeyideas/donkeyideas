import { NextRequest, NextResponse } from 'next/server';
import { hqOwner, denied } from '@/lib/hq/auth';
import { latestReport } from '@/lib/hq/run';
import { sampleReport } from '@/lib/hq/sample';
import { getStates } from '@/lib/hq/state';
import { spentThisCycle, HQ_BUDGET, cycleStart, hasClaudeKey } from '@/lib/hq/claude';

export const dynamic = 'force-dynamic';

// GET /api/hq/report — the latest HQ report plus done/snooze states and credit.
// Returns the sample report (sample: true) until a real run exists, or always
// when HQ_SAMPLE_DATA=1 or ?sample=1.
export async function GET(request: NextRequest) {
  const user = await hqOwner(request);
  if (!user) return denied();
  const forceSample = process.env.HQ_SAMPLE_DATA === '1' || new URL(request.url).searchParams.get('sample') === '1';
  const [latest, states, spent] = await Promise.all([
    forceSample ? null : latestReport(user.id).catch(() => null),
    getStates(user.id).catch(() => []),
    spentThisCycle().catch(() => 0),
  ]);
  const report = latest?.report ?? sampleReport();
  return NextResponse.json({
    report,
    states,
    credit: { spent, budget: HQ_BUDGET(), cycleStart: cycleStart().toISOString(), keySet: hasClaudeKey() },
  });
}
