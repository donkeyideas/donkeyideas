import { NextRequest, NextResponse } from 'next/server';
import { hqOwner, denied } from '@/lib/hq/auth';
import { ask } from '@/lib/hq/ask';
import { latestReport } from '@/lib/hq/run';
import { hasClaudeKey } from '@/lib/hq/claude';

export const maxDuration = 120;
export const dynamic = 'force-dynamic';

// POST /api/hq/ask — { question }
export async function POST(request: NextRequest) {
  const user = await hqOwner(request);
  if (!user) return denied();
  const body = await request.json().catch(() => ({}));
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!question) return NextResponse.json({ error: { message: 'Type a question first.' } }, { status: 400 });
  if (!hasClaudeKey()) {
    return NextResponse.json({ answer: 'Ask needs the Claude API key. Add ANTHROPIC_API_KEY in Vercel and redeploy.', queries: [], cost: 0, model: '' });
  }
  try {
    const latest = await latestReport(user.id).catch(() => null);
    return NextResponse.json(await ask({ userId: user.id, question, report: latest?.report ?? null }));
  } catch (e: any) {
    return NextResponse.json({ error: { message: `The agent could not answer: ${e?.message || 'error'}` } }, { status: 500 });
  }
}
