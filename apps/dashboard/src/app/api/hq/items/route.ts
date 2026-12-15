import { NextRequest, NextResponse } from 'next/server';
import { hqOwner, denied } from '@/lib/hq/auth';
import { setState, getStates } from '@/lib/hq/state';

// POST /api/hq/items — { id, action: 'done' | 'snooze' | 'undo' }
export async function POST(request: NextRequest) {
  const user = await hqOwner(request);
  if (!user) return denied();
  const body = await request.json().catch(() => ({}));
  const id = typeof body?.id === 'string' ? body.id.slice(0, 120) : '';
  const action = body?.action;
  if (!id || !['done', 'snooze', 'undo'].includes(action)) {
    return NextResponse.json({ error: { message: 'Send an item id and action: done, snooze or undo.' } }, { status: 400 });
  }
  await setState(user.id, id, action);
  return NextResponse.json({ states: await getStates(user.id) });
}
