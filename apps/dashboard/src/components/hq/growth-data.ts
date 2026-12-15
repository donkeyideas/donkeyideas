'use client';

// Data for the Growth page: one range for the whole page, and the four sources
// (Google Analytics, the two app stores, Search Console, HQ's own user counts).
import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api-client';
import type { HqProject } from '@/lib/hq/types';

export type GrowthRange = '7' | '30';
const KEY = 'hq-growth-range';
const subs = new Set<() => void>();
const read = (): GrowthRange => { try { return localStorage.getItem(KEY) === '7' ? '7' : '30'; } catch { return '30'; } };

export function useGrowthRange(): [GrowthRange, (r: GrowthRange) => void] {
  const r = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read, () => '30' as GrowthRange);
  const set = (v: GrowthRange) => { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } subs.forEach((f) => f()); };
  return [r, set];
}

const opts = { staleTime: 5 * 60_000, retry: 1, refetchOnWindowFocus: false } as const;
const quiet = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data).catch(() => null);

export interface GaCompany { id: string; name: string; connected: boolean; data: { totalUsers: number; sessions: number } | null; error: string | null }
export interface GaData { totalCompanies: number; connectedCompanies: number; companies: GaCompany[]; aggregated: { totalUsers: number; totalSessions: number } | null }
export function useGa(range: GrowthRange) {
  return useQuery<GaData | null>({ queryKey: ['hq-growth-ga', range], queryFn: () => quiet(api.get(`/companies/consolidated/analytics?dateRange=${range}d`)), ...opts });
}

export interface StoreCompany { id: string; name: string; connected: boolean; data: { overview: { averageRating: number; totalReviews: number }; installTimeSeries?: { installs: number }[] } | null; error: string | null }
export interface StoreData { connectedCompanies: number; companies: StoreCompany[] }
export function useStores(range: GrowthRange) {
  return useQuery<{ ios: StoreData | null; play: StoreData | null }>({
    queryKey: ['hq-growth-stores', range],
    queryFn: async () => {
      const [ios, play] = await Promise.all([
        quiet<StoreData>(api.get(`/companies/consolidated/app-store?dateRange=${range}d`)),
        quiet<StoreData>(api.get(`/companies/consolidated/play-store?dateRange=${range}d`)),
      ]);
      return { ios, play };
    },
    ...opts,
  });
}

export function useSearch(range: GrowthRange) {
  return useQuery<{ ok: boolean; overview?: { totalClicks: number; totalImpressions: number; avgCtr: number; avgPosition: number }; error?: string } | null>({
    queryKey: ['hq-growth-search', range],
    queryFn: () => quiet(api.get(`/hq/growth/search?range=${range}`)),
    ...opts,
  });
}

/** Installs in the range for one company in one store, or null when the store sent no daily series. */
export function installsOf(c: StoreCompany | undefined): number | null {
  const s = c?.data?.installTimeSeries;
  return s && s.length ? s.reduce((a, d) => a + (d.installs || 0), 0) : null;
}

/** Downloads in the range across both stores for a company id, or null when neither store reports it. */
export function downloadsFor(stores: { ios: StoreData | null; play: StoreData | null } | null | undefined, companyId: string): number | null {
  const a = installsOf(stores?.ios?.companies.find((c) => c.id === companyId));
  const b = installsOf(stores?.play?.companies.find((c) => c.id === companyId));
  return a == null && b == null ? null : (a || 0) + (b || 0);
}

/** Review-weighted store rating for a company across both stores. */
export function ratingFor(stores: { ios: StoreData | null; play: StoreData | null } | null | undefined, companyId: string): number | null {
  let w = 0, sum = 0;
  for (const s of [stores?.ios, stores?.play]) {
    const o = s?.companies.find((c) => c.id === companyId)?.data?.overview;
    if (o && o.totalReviews > 0 && o.averageRating > 0) { sum += o.averageRating * o.totalReviews; w += o.totalReviews; }
  }
  return w ? sum / w : null;
}

export function totalDownloads(stores: { ios: StoreData | null; play: StoreData | null } | null | undefined): number | null {
  const all = [...(stores?.ios?.companies || []), ...(stores?.play?.companies || [])].map(installsOf).filter((v): v is number => v != null);
  return all.length ? all.reduce((a, b) => a + b, 0) : null;
}

/** New users in the range from HQ's counters: the 7-day count, or the 30-day daily series added up. */
export function newUsers(p: HqProject, range: GrowthRange): number | null {
  if (range === '7') return p.new7;
  return p.series ? p.series.reduce((a, b) => a + b, 0) : null;
}
