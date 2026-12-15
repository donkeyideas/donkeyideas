'use client';

// Live database check, shared by the Engine room and the run strip.
import { useCallback, useEffect, useState } from 'react';
import type { ConnectionCheck } from '@/lib/hq/connections';

type State = { checks: ConnectionCheck[]; checkedAt: string } | null;
let cache: State = null;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

async function load() {
  if (!inflight) {
    inflight = fetch('/api/hq/connections', { cache: 'no-store' })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j?.error?.message || 'Check failed'); cache = j; })
      .finally(() => { inflight = null; listeners.forEach((l) => l()); });
  }
  return inflight;
}

export function useConnections(auto = true) {
  const [, force] = useState(0);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    if (auto && !cache) { setChecking(true); load().catch((e) => setError(e.message)).finally(() => setChecking(false)); }
    return () => { listeners.delete(l); };
  }, [auto]);
  const recheck = useCallback(async () => {
    setChecking(true); setError(null);
    try { await load(); } catch (e: any) { setError(e.message); } finally { setChecking(false); }
  }, []);
  return { data: cache, checking, error, recheck };
}
