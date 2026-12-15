'use client';

// HQ Money: the classic dashboard's numbers, organized. Period numbers (P&L)
// follow the month picker; balances (cash, assets, liabilities, equity) are
// always as of today, because a month filter on the books would only show
// that month's movements. Same endpoint as the classic dashboard.
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import api from '@/lib/api-client';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { NotificationModal } from '@/components/ui/notification-modal';
import { CreateCompanyModal } from '@/components/companies/create-company-modal';
import { useTone, Panel, Btn, usd } from './ui';
import { useMoney, useBurn, monthKey, monthLabel, type Money, type MoneyCompany } from './use-money';

const pct1 = (v: number) => `${v.toFixed(1)}%`;

function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: React.ReactNode; tone?: 'up' | 'down' }) {
  const t = useTone();
  return (
    <div className={`px-5 py-4 border-b lg:border-b-0 lg:border-r last:border-0 ${t.line}`}>
      <div className={`text-[13px] ${t.muted}`}>{label}</div>
      <div className={`text-[28px] font-semibold leading-tight mt-1 tabular-nums ${tone === 'down' ? t.down : tone === 'up' ? t.up : t.text}`}>{value}</div>
      {sub && <div className={`text-[12.5px] mt-1 ${t.muted}`}>{sub}</div>}
    </div>
  );
}

function Line({ label, value, strong, indent, tone }: { label: string; value: number; strong?: boolean; indent?: boolean; tone?: 'up' | 'down' }) {
  const t = useTone();
  return (
    <div className={`flex justify-between gap-4 py-2 border-b last:border-0 text-[14px] ${t.line} ${strong ? 'font-semibold' : ''}`}>
      <span className={`${indent ? 'pl-4' : ''} ${strong ? t.text : t.muted}`}>{label}</span>
      <span className={`tabular-nums ${tone === 'down' ? t.down : tone === 'up' ? t.up : t.text}`}>{usd(value)}</span>
    </div>
  );
}

function Ratio({ label, value, note, state }: { label: string; value: string; note: string; state: 'ok' | 'warn' | 'bad' | 'none' }) {
  const t = useTone();
  const color = state === 'bad' ? t.down : state === 'ok' ? t.up : state === 'warn' ? (t.light ? 'text-amber-700' : 'text-amber-400') : t.text;
  return (
    <div className={`py-2.5 border-b last:border-0 ${t.line}`}>
      <div className="flex justify-between gap-4 text-[14px]">
        <span className={t.muted}>{label}</span>
        <span className={`font-semibold tabular-nums ${color}`}>{value}</span>
      </div>
      <p className={`text-[12.5px] mt-0.5 ${t.faint}`}>{note}</p>
    </div>
  );
}

function CompanyTable({ rows, onOpen }: { rows: MoneyCompany[]; onOpen: (c: MoneyCompany) => void }) {
  const t = useTone();
  const [showIdle, setShowIdle] = useState(false);
  const active = rows.filter((c) => c.revenue || c.expenses || c.cashBalance).sort((a, b) => b.revenue - a.revenue || b.expenses - a.expenses);
  const idle = rows.filter((c) => !(c.revenue || c.expenses || c.cashBalance)).sort((a, b) => a.name.localeCompare(b.name));
  const list = showIdle ? [...active, ...idle] : active;
  const sum = (k: keyof MoneyCompany) => rows.reduce((s, c) => s + (Number(c[k]) || 0), 0);
  const th = `py-2 px-2 text-left font-normal text-[12.5px] border-b ${t.line} ${t.muted}`;
  const td = `py-2 px-2 border-b ${t.line}`;
  return (
    <div className="overflow-x-auto -mx-2">
      <table className="w-full text-[13.5px] min-w-[640px]">
        <thead>
          <tr>
            <th className={th}>Company</th>
            <th className={`${th} text-right`}>Revenue</th>
            <th className={`${th} text-right`}>Expenses</th>
            <th className={`${th} text-right`}>Net</th>
            <th className={`${th} text-right`}>Cash today</th>
            <th className={`${th} text-right`}>Entries</th>
          </tr>
        </thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.id} className={t.hover}>
              <td className={td}>
                <button type="button" onClick={() => onOpen(c)} className={`font-semibold text-left underline-offset-4 hover:underline ${t.text}`} title="Open its Financial Hub">{c.name}</button>
              </td>
              <td className={`${td} text-right tabular-nums`}>{usd(c.revenue)}</td>
              <td className={`${td} text-right tabular-nums`}>{usd(c.expenses)}</td>
              <td className={`${td} text-right tabular-nums ${c.profit < 0 ? t.down : c.profit > 0 ? t.up : ''}`}>{usd(c.profit)}</td>
              <td className={`${td} text-right tabular-nums`}>{usd(c.cashBalance)}</td>
              <td className={`${td} text-right tabular-nums ${t.muted}`}>{c.transactionCount ? c.transactionCount.toLocaleString('en-US') : 'None'}</td>
            </tr>
          ))}
          <tr className="font-semibold">
            <td className="py-2.5 px-2">Total, {rows.length} companies</td>
            <td className="py-2.5 px-2 text-right tabular-nums">{usd(sum('revenue'))}</td>
            <td className="py-2.5 px-2 text-right tabular-nums">{usd(sum('expenses'))}</td>
            <td className={`py-2.5 px-2 text-right tabular-nums ${sum('profit') < 0 ? t.down : ''}`}>{usd(sum('profit'))}</td>
            <td className="py-2.5 px-2 text-right tabular-nums">{usd(sum('cashBalance'))}</td>
            <td />
          </tr>
        </tbody>
      </table>
      {idle.length > 0 && (
        <button type="button" onClick={() => setShowIdle(!showIdle)} className={`mt-2 ml-2 text-[13px] underline underline-offset-4 ${t.muted}`}>
          {showIdle ? 'Hide' : 'Show'} {idle.length} {idle.length === 1 ? 'company' : 'companies'} with nothing in this period
        </button>
      )}
    </div>
  );
}

export function MoneyView() {
  const t = useTone();
  const router = useRouter();
  const { companies: storeCompanies, setCurrentCompany } = useAppStore();
  const [month, setMonth] = useState('');
  const period = useMoney(month || undefined);
  const books = useMoney(); // balances are always all-time
  const burn = useBurn(3);
  const [showCreate, setShowCreate] = useState(false);
  const [confirmRebuild, setConfirmRebuild] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const [note, setNote] = useState<{ isOpen: boolean; title: string; message: string; type: 'success' | 'error' }>({ isOpen: false, title: '', message: '', type: 'success' });

  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => monthKey(i)), []);
  const p: Money | undefined = period.data;
  const b: Money | undefined = books.data;

  const openCompany = (c: MoneyCompany) => {
    const match = storeCompanies.find((x) => x.id === c.id);
    setCurrentCompany(match || { id: c.id, name: c.name, status: 'active', logo: c.logo ?? null });
    router.push('/app/financials');
  };

  const rebuild = async () => {
    setRebuilding(true);
    try {
      const res = await api.post('/companies/consolidated/rebuild-all-balance-sheets');
      setNote({ isOpen: true, title: 'Success', message: res.data?.message || 'Balance sheets rebuilt for all companies', type: 'success' });
      await Promise.all([period.refetch(), books.refetch()]);
    } catch (e: any) {
      setNote({ isOpen: true, title: 'Error', message: e?.response?.data?.error?.message || 'Failed to rebuild balance sheets', type: 'error' });
    } finally {
      setRebuilding(false);
      setConfirmRebuild(false);
    }
  };

  const periodName = month ? monthLabel(month) : 'All time';
  const failed = period.error || books.error;

  let body: React.ReactNode;
  if (failed) {
    body = (
      <p className={`rounded-xl px-4 py-3 text-[14px] ${t.well} ${t.down}`}>
        Could not load the books: {String((failed as any)?.response?.data?.error?.message || (failed as any)?.message || failed)}. The classic dashboard reads the same data, so check it there too.
      </p>
    );
  } else if (!p || !b) {
    body = <p className={`text-[14px] ${t.muted}`}>Loading the books…</p>;
  } else {
    const rev = p.totalRevenue, cogs = p.totalCOGS, opex = p.totalOperatingExpenses, net = p.netProfit;
    const gross = rev - cogs;
    const grossM = rev > 0 ? (gross / rev) * 100 : null;
    const opM = rev > 0 ? ((rev - cogs - opex) / rev) * 100 : null;
    const netM = rev > 0 ? (net / rev) * 100 : null;
    const al = b.totalLiabilities > 0 ? b.totalAssets / b.totalLiabilities : null;
    const eq = b.totalAssets > 0 ? ((b.totalAssets - b.totalLiabilities) / b.totalAssets) * 100 : null;
    const runway = burn.burn != null && burn.burn > 0 ? b.totalCashBalance / burn.burn : null;
    const lastMonths = `${monthLabel(burn.months[burn.months.length - 1], true)} to ${monthLabel(burn.months[0], true)}`;
    const balances = Math.abs(b.totalAssets - (b.totalLiabilities + b.totalEquity)) < 0.01;

    body = (
      <>
        <section className={`grid grid-cols-2 lg:grid-cols-4 border rounded-2xl ${t.card}`} aria-label="Headline numbers">
          <Tile label="Cash today" value={usd(b.totalCashBalance)} sub={`Across ${b.activeCompanies} companies`} />
          <Tile label={`Revenue, ${month ? monthLabel(month) : 'all time'}`} value={usd(rev)} sub={grossM != null ? `${pct1(grossM)} gross margin` : 'No revenue in this period'} />
          <Tile label="Expenses" value={usd(p.totalExpenses)} sub={`${usd(cogs)} cost of revenue, ${usd(opex)} operating`} />
          <Tile label="Net profit" value={usd(net)} tone={net < 0 ? 'down' : net > 0 ? 'up' : undefined} sub={netM != null ? `${pct1(netM)} of revenue` : undefined} />
        </section>

        <div className="mt-5">
          <Panel title="By company" sub={`${periodName}. Cash is as of today. Pick a company to open its Financial Hub.`}>
            <CompanyTable rows={p.companies.map((c) => ({ ...c, cashBalance: b.companies.find((x) => x.id === c.id)?.cashBalance ?? c.cashBalance }))} onOpen={openCompany} />
          </Panel>
        </div>

        <div className="grid gap-5 mt-5 lg:grid-cols-3 items-start">
          <Panel title="Profit and loss" sub={periodName}>
            <Line label="Revenue" value={rev} strong />
            <Line label="Cost of revenue" value={-cogs} indent />
            <Line label="Gross profit" value={gross} strong />
            <Line label="Operating expenses" value={-opex} indent />
            <Line label="Net profit" value={net} strong tone={net < 0 ? 'down' : net > 0 ? 'up' : undefined} />
          </Panel>

          <Panel title="Balance sheet" sub="As of today, all companies">
            <Line label="Total assets" value={b.totalAssets} strong />
            <Line label="Cash" value={b.totalCashBalance} indent />
            <Line label="Total liabilities" value={b.totalLiabilities} strong />
            <Line label="Total equity" value={b.totalEquity} strong />
            <p className={`text-[12.5px] mt-3 ${balances ? t.muted : t.down}`}>
              {balances ? 'Assets equal liabilities plus equity.' : `Off by ${usd(b.totalAssets - b.totalLiabilities - b.totalEquity)}. Rebuilding the balance sheets usually fixes this.`}
            </p>
          </Panel>

          <Panel title="Health" sub="With what each number means">
            <Ratio label="Cash runway" value={runway != null ? `${runway.toFixed(runway < 10 ? 1 : 0)} months` : burn.loading ? '…' : burn.burn != null ? 'Not burning' : '–'}
              note={burn.burn == null ? 'Needs the last three months of books.' : burn.burn > 0 ? `Cash today over the average net burn of ${usd(burn.burn)} a month (${lastMonths}).` : `Revenue covered expenses on average, ${lastMonths}.`}
              state={runway == null ? (burn.burn != null && burn.burn <= 0 ? 'ok' : 'none') : runway < 6 ? 'bad' : runway < 12 ? 'warn' : 'ok'} />
            <Ratio label="Gross margin" value={grossM != null ? pct1(grossM) : '–'} note="Revenue left after the direct cost of delivering it." state={grossM == null ? 'none' : grossM < 40 ? 'warn' : 'ok'} />
            <Ratio label="Operating margin" value={opM != null ? pct1(opM) : '–'} note="What is left after running costs too." state={opM == null ? 'none' : opM < 0 ? 'bad' : opM < 10 ? 'warn' : 'ok'} />
            <Ratio label="Assets to liabilities" value={al != null ? `${al.toFixed(2)}x` : '–'} note="Above 1.5x is comfortable. The classic dashboard calls this the current ratio." state={al == null ? 'none' : al < 1 ? 'bad' : al < 1.5 ? 'warn' : 'ok'} />
            <Ratio label="Equity share of assets" value={eq != null ? pct1(eq) : '–'} note="How much of what the companies own is not owed to anyone." state={eq == null ? 'none' : eq < 10 ? 'warn' : 'ok'} />
          </Panel>
        </div>
      </>
    );
  }

  return (
    <div className="max-w-[1260px]">
      <section className="pt-2 pb-6 flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className={`font-serif italic font-normal text-[40px] sm:text-[50px] leading-[1.03] tracking-tight ${t.text}`}>Money</h1>
          <p className={`text-[14px] mt-2 ${t.muted}`}>Every company in your books, from the same numbers as the classic dashboard.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <label className={`text-[13px] ${t.muted}`} htmlFor="hq-month">Period</label>
          <select id="hq-month" value={month} onChange={(e) => setMonth(e.target.value)}
            className={`px-3 py-1.5 rounded-lg border text-[13.5px] font-semibold ${t.light ? 'bg-white border-slate-300 text-slate-900 [&>option]:bg-white' : 'bg-white/[0.04] border-white/15 text-white [&>option]:bg-[#141414]'}`}>
            <option value="">All time</option>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
          <Btn onClick={() => setShowCreate(true)}>New company</Btn>
          <Btn onClick={() => setConfirmRebuild(true)}>Rebuild balance sheets</Btn>
        </div>
      </section>

      {body}

      <CreateCompanyModal isOpen={showCreate} onClose={() => setShowCreate(false)} />
      <ConfirmModal
        isOpen={confirmRebuild}
        onClose={() => setConfirmRebuild(false)}
        onConfirm={rebuild}
        title="Rebuild All Balance Sheets"
        message="This will rebuild balance sheets and cash flow for ALL companies. This may take a few moments. Continue?"
        confirmText="Rebuild All"
        cancelText="Cancel"
        variant="info"
        loading={rebuilding}
      />
      <NotificationModal isOpen={note.isOpen} onClose={() => setNote({ ...note, isOpen: false })} title={note.title} message={note.message} type={note.type} />
    </div>
  );
}
