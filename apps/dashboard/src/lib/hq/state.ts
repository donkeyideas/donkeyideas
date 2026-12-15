// Done / snooze for HQ items. Stored per owner, keyed by the item's stable id.
import { prisma } from '@donkey-ideas/database';
import type { HqItemStateRow } from './types';

/** YYYY-MM-DD in New York, the day a briefing belongs to. */
export function nyDate(d = new Date()): string {
  return d.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
}

/** Start of the next New York morning (6 AM), when a snooze ends. */
export function nextMorning(now = new Date()): Date {
  const today = nyDate(now);
  // 6 AM New York is 11:00 UTC in winter, 10:00 UTC in summer.
  for (const hourUtc of [10, 11]) {
    const cand = new Date(`${today}T${String(hourUtc).padStart(2, '0')}:00:00Z`);
    const local = cand.toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false });
    if (Number(local) === 6) {
      if (cand > now) return cand;
      return new Date(cand.getTime() + 86_400_000);
    }
  }
  return new Date(now.getTime() + 18 * 3_600_000);
}

export async function getStates(userId: string): Promise<HqItemStateRow[]> {
  const rows = await prisma.hqItemState.findMany({ where: { userId } }).catch(() => []);
  return rows.map((r) => ({ itemKey: r.itemKey, state: r.state as 'done' | 'snoozed', until: r.until ? r.until.toISOString() : null, updatedAt: r.updatedAt.toISOString() }));
}

export async function setState(userId: string, itemKey: string, action: 'done' | 'snooze' | 'undo'): Promise<void> {
  if (action === 'undo') {
    await prisma.hqItemState.deleteMany({ where: { userId, itemKey } });
    return;
  }
  const state = action === 'done' ? 'done' : 'snoozed';
  const until = action === 'snooze' ? nextMorning() : null;
  await prisma.hqItemState.upsert({
    where: { userId_itemKey: { userId, itemKey } },
    create: { userId, itemKey, state, until },
    update: { state, until },
  });
}

/** Whether an item is out of today's list, given its saved state. */
export function isHidden(s: HqItemStateRow | undefined, now = new Date()): 'done' | 'snoozed' | null {
  if (!s) return null;
  if (s.state === 'snoozed') return s.until && new Date(s.until) > now ? 'snoozed' : null;
  if (s.state === 'done') return nyDate(new Date(s.updatedAt)) === nyDate(now) ? 'done' : null;
  return null;
}
