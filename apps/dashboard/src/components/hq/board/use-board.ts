'use client';

// Board state: load once, change optimistically, then take the server's copy.
// A newer change always wins over an older reply, so fast edits never flicker
// back.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { BoardPayload, BoardCard, BoardList } from '@/lib/hq/board';

export type { BoardPayload, BoardCard, BoardList };
export type BoardOp = Record<string, unknown> & { op: string };

export function useBoard() {
  const [data, setData] = useState<BoardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const res = await fetch('/api/hq/board', { cache: 'no-store' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j?.error?.message || 'Could not load the board');
    setData(j);
    setLoadError(null);
  }, []);

  useEffect(() => { load().catch((e) => setLoadError(e.message)); }, [load]);

  const send = useCallback(async (op: BoardOp, optimistic?: (d: BoardPayload) => BoardPayload) => {
    const mine = ++seq.current;
    if (optimistic) setData((d) => (d ? optimistic(d) : d));
    try {
      const res = await fetch('/api/hq/board', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(op) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error?.message || 'Could not save that change');
      if (mine === seq.current) setData(j);
      return true;
    } catch (e: any) {
      setError(e.message);
      if (mine === seq.current) load().catch(() => {});
      return false;
    }
  }, [load]);

  return { data, setData, error, setError, loadError, send, reload: load };
}

/** Apply a change to one card in the local copy. */
export function patchCard(d: BoardPayload, id: string, patch: Partial<BoardCard>): BoardPayload {
  return { ...d, lists: d.lists.map((l) => ({ ...l, cards: l.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) })) };
}

export function findCard(d: BoardPayload | null, id: string | null): BoardCard | null {
  if (!d || !id) return null;
  for (const l of d.lists) for (const c of l.cards) if (c.id === id) return c;
  return d.archivedCards.find((c) => c.id === id) || null;
}
