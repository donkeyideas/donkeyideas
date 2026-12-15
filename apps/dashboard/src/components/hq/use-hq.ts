'use client';

// One client hook for every HQ screen: the report, done/snooze states, the
// credit meter, and the actions. Optimistic updates for done/snooze.
import { useCallback, useEffect, useState } from 'react';
import type { HqReport, HqItem, HqItemStateRow } from '@/lib/hq/types';

export interface Credit { spent: number; budget: number; cycleStart: string; keySet: boolean }

let cache: { report: HqReport; states: HqItemStateRow[]; credit: Credit } | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function load(): Promise<void> {
  const res = await fetch('/api/hq/report', { cache: 'no-store' });
  if (!res.ok) throw new Error(res.status === 403 ? 'HQ is for the owner account only.' : `Could not load HQ (HTTP ${res.status}).`);
  cache = await res.json();
  emit();
}

const nyDate = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

export function itemHidden(states: HqItemStateRow[], id: string): 'done' | 'snoozed' | null {
  const s = states.find((x) => x.itemKey === id);
  if (!s) return null;
  if (s.state === 'snoozed') return s.until && new Date(s.until) > new Date() ? 'snoozed' : null;
  if (s.state === 'done') return nyDate(new Date(s.updatedAt)) === nyDate(new Date()) ? 'done' : null;
  return null;
}

export function useHq() {
  const [, force] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    if (!cache) load().catch((e) => setError(e.message));
    return () => { listeners.delete(l); };
  }, []);

  const act = useCallback(async (id: string, action: 'done' | 'snooze' | 'undo') => {
    if (!cache) return;
    const now = new Date().toISOString();
    const rest = cache.states.filter((s) => s.itemKey !== id);
    cache = {
      ...cache,
      states: action === 'undo' ? rest : [...rest, { itemKey: id, state: action === 'done' ? 'done' : 'snoozed', until: action === 'snooze' ? new Date(Date.now() + 20 * 3_600_000).toISOString() : null, updatedAt: now }],
    };
    emit();
    const res = await fetch('/api/hq/items', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, action }) });
    if (res.ok && cache) { cache = { ...cache, states: (await res.json()).states }; emit(); }
  }, []);

  const runNow = useCallback(async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch('/api/hq/run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error?.message || 'Run failed');
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRunning(false);
    }
  }, []);

  const report = cache?.report ?? null;
  const states = cache?.states ?? [];
  const open = (i: HqItem) => !itemHidden(states, i.id);
  const rankedOpen = report ? report.items.filter((i) => i.rank && open(i)).length : 0;

  return { report, states, credit: cache?.credit ?? null, error, running, act, runNow, rankedOpen, reload: load };
}
