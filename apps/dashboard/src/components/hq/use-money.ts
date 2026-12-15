'use client';

// The books, from the same endpoint the classic dashboard uses
// (/api/companies/consolidated/financials/v2), so the numbers match exactly.
// Unlike the classic hook, a failed load is shown as an error, not as zeros.
import { useQueries, useQuery } from '@tanstack/react-query';
import api from '@/lib/api-client';

export interface MoneyCompany {
  id: string;
  name: string;
  logo?: string | null;
  projectStatus?: string | null;
  dataStatus?: string;
  transactionCount: number;
  hasStatements: boolean;
  revenue: number;
  cogs: number;
  operatingExpenses: number;
  expenses: number;
  profit: number;
  cashBalance: number;
  valuation: number;
}

export interface Money {
  totalRevenue: number;
  totalCOGS: number;
  totalOperatingExpenses: number;
  totalExpenses: number;
  netProfit: number;
  profitMargin: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  totalCashBalance: number;
  totalValuation: number;
  activeCompanies: number;
  companies: MoneyCompany[];
  balanceSheetBalances?: boolean;
}

/** YYYY-MM for this month (back = 0), last month (1), and so on. */
export function monthKey(back = 0, from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth() - back, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key: string, short = false): string {
  const d = new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1);
  return d.toLocaleDateString('en-US', short ? { month: 'long' } : { month: 'long', year: 'numeric' });
}

const fetchMoney = async (month?: string): Promise<Money> => {
  const res = await api.get(month ? `/companies/consolidated/financials/v2?month=${month}` : '/companies/consolidated/financials/v2');
  const d = res.data || {};
  return { ...d, companies: Array.isArray(d.companies) ? d.companies : [] };
};

export function useMoney(month?: string) {
  return useQuery<Money>({ queryKey: ['hq-money', month || 'all'], queryFn: () => fetchMoney(month), staleTime: 120_000, retry: 1 });
}

/** Average monthly net burn (expenses minus revenue) over the last full months. */
export function useBurn(months = 3) {
  const keys = Array.from({ length: months }, (_, i) => monthKey(i + 1));
  const qs = useQueries({ queries: keys.map((k) => ({ queryKey: ['hq-money', k], queryFn: () => fetchMoney(k), staleTime: 120_000, retry: 1 })) });
  const loaded = qs.every((q) => q.data);
  if (!loaded) return { loading: qs.some((q) => q.isLoading), burn: null as number | null, months: keys };
  const burn = qs.reduce((s, q) => s + (q.data!.totalExpenses - q.data!.totalRevenue), 0) / months;
  return { loading: false, burn, months: keys };
}

/** The last `n` months of books, oldest first, sharing the cache with useMoney(month). */
export function useMoneyMonths(n: number) {
  const keys = Array.from({ length: n }, (_, i) => monthKey(n - 1 - i));
  const qs = useQueries({ queries: keys.map((k) => ({ queryKey: ['hq-money', k], queryFn: () => fetchMoney(k), staleTime: 120_000, retry: 1 })) });
  return keys.map((key, i) => ({ key, data: qs[i].data, loading: qs[i].isLoading, failed: !!qs[i].error }));
}
