'use client';

// The Overview tab of the company page: a summary of every other tab, so most
// days you never need to open them.
import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api-client';
import { useMoney, useMoneyMonths, monthKey, monthLabel } from './use-money';
import { useCompanyList } from './company-frame';
import { useTone, Panel, Btn, usd, fmt, ago } from './ui';

interface Overview {
  month: string;
  budget: { period: string; type: string; income: number; expense: number } | null;
  valuation: { amount: number | null; score: number; method: string; at: string } | null;
  board: { boards: number; total: number; open: number; dueSoon: number; overdue: number };
  documents: { count: number; last: { name: string; at: string } | null };
  team: { active: number; pending: number };
  investors: { count: number; active: number; lastLogin: string | null };
  decks: number;
  activity: { at: string; text: string }[];
  profile: { stage: string | null; about: string | null; targetMarket: string | null; customers: number | null; teamSize: number | null; funding: number | null; monthlyRevenue: number | null; filled: number; of: number } | null;
}

const short = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, 1).toLocaleDateString('en-US', { month: 'short' });
const signedUsd = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${usd(Math.abs(v))}`;
const niceDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' });

function Chart({ months }: { months: { key: string; revenue: number; expenses: number }[] }) {
  const t = useTone();
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 230, L = 52, B = 26, T = 12;
  const max = Math.max(1, ...months.flatMap((m) => [m.revenue, m.expenses]));
  const mag = Math.pow(10, Math.floor(Math.log10(max)));
  const step = max / mag > 5 ? 2 * mag : max / mag > 2 ? mag : mag / 2;
  const top = Math.ceil(max / step) * step;
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const gw = (W - L) / months.length;
  const bw = Math.min(24, gw / 3.4);
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  const short$ = (v: number) => (v >= 1000 ? `$${+(v / 1000).toFixed(1)}k` : `$${Math.round(v)}`);
  const h = hover != null ? months[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Revenue and expenses by month" onMouseLeave={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="var(--hq-line)" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11.5" fill="var(--hq-muted)">{short$(v)}</text>
          </g>
        ))}
        {months.map((m, i) => {
          const cx = L + gw * i + gw / 2;
          return (
            <g key={m.key} opacity={hover == null || hover === i ? 1 : 0.45}>
              <rect x={L + gw * i} y={T} width={gw} height={H - T - B} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${monthLabel(m.key)}: revenue ${usd(m.revenue)}, expenses ${usd(m.expenses)}`} />
              <rect x={cx - bw - 1} y={y(m.revenue)} width={bw} height={Math.max(0, y(0) - y(m.revenue))} rx="4" fill="var(--hq-blue)" pointerEvents="none" />
              <rect x={cx + 1} y={y(m.expenses)} width={bw} height={Math.max(0, y(0) - y(m.expenses))} rx="4" fill="var(--hq-terra)" pointerEvents="none" />
              <text x={cx} y={H - 7} textAnchor="middle" fontSize="11.5" fill="var(--hq-muted)">{short(m.key)}</text>
            </g>
          );
        })}
      </svg>
      {h && (
        <div className={`absolute top-1 pointer-events-none border rounded-xl px-3 py-2 text-[12.5px] shadow-[var(--hq-shadow)] bg-[var(--hq-card)] ${t.line}`}
          style={{ left: `${Math.min(70, ((hover! + 0.5) / months.length) * 100)}%` }}>
          <div className={`font-semibold ${t.text}`}>{monthLabel(h.key)}</div>
          <div className={`tabular-nums ${t.muted}`}>Revenue <b className={t.text}>{usd(h.revenue)}</b></div>
          <div className={`tabular-nums ${t.muted}`}>Expenses <b className={t.text}>{usd(h.expenses)}</b></div>
          <div className={`tabular-nums ${t.muted}`}>Net <b className={h.revenue - h.expenses < 0 ? t.down : t.up}>{signedUsd(h.revenue - h.expenses)}</b></div>
        </div>
      )}
    </div>
  );
}

export function CompanyOverview() {
  const t = useTone();
  const { current } = useCompanyList();
  const month = monthKey(0);
  const m = monthLabel(month, true);
  const months = useMoneyMonths(6);
  const all = useMoney();
  const [table, setTable] = useState(false);
  const ov = useQuery<Overview>({
    queryKey: ['hq-company', current?.id, month],
    queryFn: async () => (await api.get(`/hq/company/${current!.id}?month=${month}`)).data,
    enabled: !!current?.id,
    staleTime: 60_000,
    retry: 1,
  });
  if (!current) return <p className={t.muted}>Loading companies…</p>;

  const rowOf = (d: typeof months[number]['data']) => d?.companies.find((c) => c.id === current.id);
  const series = months.map((x) => { const r = rowOf(x.data); return { key: x.key, revenue: r?.revenue || 0, expenses: r?.expenses || 0, ready: !!x.data }; });
  const ready = series.every((s) => s.ready);
  const cur = series[series.length - 1];
  const prev = series[series.length - 2];
  const full = series.slice(-4, -1); // last three full months
  const burn = full.every((s) => s.ready) ? full.reduce((a, s) => a + (s.expenses - s.revenue), 0) / full.length : null;
  const cash = all.data?.companies.find((c) => c.id === current.id)?.cashBalance ?? null;
  const runway = burn != null && burn > 0 && cash != null ? cash / burn : null;
  const tot = { revenue: series.reduce((a, s) => a + s.revenue, 0), expenses: series.reduce((a, s) => a + s.expenses, 0) };
  const o = ov.data;
  const b = o?.budget;

  const cmpRows: [string, number, number, number][] = b
    ? [
        ['Revenue', cur.revenue, b.income, cur.revenue - b.income],
        ['Expenses', cur.expenses, b.expense, b.expense - cur.expenses],
        ['Net', cur.revenue - cur.expenses, b.income - b.expense, cur.revenue - cur.expenses - (b.income - b.expense)],
      ]
    : [
        ['Revenue', cur.revenue, prev.revenue, cur.revenue - prev.revenue],
        ['Expenses', cur.expenses, prev.expenses, prev.expenses - cur.expenses],
        ['Net', cur.revenue - cur.expenses, prev.revenue - prev.expenses, cur.revenue - cur.expenses - (prev.revenue - prev.expenses)],
      ];
  const runwayColor = runway == null ? 'var(--hq-sage)' : runway < 6 ? 'var(--hq-terra)' : runway < 12 ? 'var(--hq-ochre)' : 'var(--hq-sage)';

  const tile = (href: string, label: string, value: string, sub: string, tone?: string) => (
    <Link href={href} className={`group border rounded-2xl px-5 py-4 flex flex-col transition-colors hover:border-[var(--hq-line-strong)] ${t.card}`}>
      <span className={`text-[13px] ${t.muted}`}>{label}</span>
      <span className={`text-[22px] font-semibold leading-tight mt-1 tabular-nums ${tone || t.text}`}>{value}</span>
      <span className={`text-[12.5px] mt-0.5 ${t.muted}`}>{sub}</span>
      <span className={`text-[12.5px] mt-auto pt-3 ${t.faint} group-hover:underline underline-offset-4`}>Open {label}</span>
    </Link>
  );
  const loadingTile = ov.isLoading ? '…' : '–';

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel
          className="h-full"
          title="Revenue and expenses, last 6 months"
          sub={ready ? `${usd(tot.revenue)} in, ${usd(tot.expenses)} out, net ${signedUsd(tot.revenue - tot.expenses)}.` : 'Loading the books…'}
          right={
            <div className="flex items-center gap-4">
              <span className={`hidden sm:flex gap-3 text-[12.5px] ${t.muted}`}>
                <span className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-[3px] bg-[var(--hq-blue)]" />Revenue</span>
                <span className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-[3px] bg-[var(--hq-terra)]" />Expenses</span>
              </span>
              <Btn small onClick={() => setTable(!table)}>{table ? 'Show as chart' : 'Show as table'}</Btn>
            </div>
          }
        >
          {table ? (
            <table className="w-full text-[13.5px]">
              <thead><tr className={t.muted}><th className="text-left font-medium pb-2">Month</th><th className="text-right font-medium pb-2">Revenue</th><th className="text-right font-medium pb-2">Expenses</th><th className="text-right font-medium pb-2">Net</th></tr></thead>
              <tbody>
                {series.map((s) => (
                  <tr key={s.key} className={`border-t ${t.line}`}>
                    <td className="py-2">{monthLabel(s.key)}</td>
                    <td className="py-2 text-right tabular-nums">{usd(s.revenue)}</td>
                    <td className="py-2 text-right tabular-nums">{usd(s.expenses)}</td>
                    <td className={`py-2 text-right tabular-nums ${s.revenue - s.expenses < 0 ? t.down : t.text}`}>{signedUsd(s.revenue - s.expenses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : ready ? <Chart months={series} /> : <div className="h-[230px]" />}
        </Panel>

        <Panel className="h-full" title={b ? `${m} against budget` : `${m} so far`} sub={b ? `From ${b.period}` : 'Against last month. No budget covers this month.'}>
          <table className="w-full text-[13.5px]">
            <thead><tr className={t.muted}><th /><th className="text-right font-medium pb-2">Actual</th><th className="text-right font-medium pb-2">{b ? 'Budget' : 'Last month'}</th><th className="text-right font-medium pb-2">{b ? 'Off by' : 'Change'}</th></tr></thead>
            <tbody>
              {cmpRows.map(([name, a, ref, diff], i) => (
                <tr key={name} className={`border-t ${i === 2 ? 'border-[var(--hq-line-strong)] font-semibold' : t.line}`}>
                  <td className="py-2">{name}</td>
                  <td className="py-2 text-right tabular-nums">{ready ? usd(a) : '…'}</td>
                  <td className={`py-2 text-right tabular-nums ${t.muted}`}>{ready || b ? usd(ref) : '…'}</td>
                  <td className={`py-2 text-right tabular-nums ${!ready ? t.muted : diff < 0 ? t.down : diff > 0 ? t.up : t.muted}`}>{ready ? signedUsd(diff) : '…'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className={`mt-5 text-[13px] ${t.muted}`}>Runway at the last three months&apos; burn</div>
          <div className={`text-[22px] font-semibold tabular-nums ${t.text}`}>
            {burn == null ? '…' : runway != null ? `${runway.toFixed(runway < 10 ? 1 : 0)} months` : 'Paying for itself'}
          </div>
          <div className="h-1.5 mt-1.5 rounded-full bg-[var(--hq-well)] overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${runway != null ? Math.min(100, (runway / 12) * 100) : burn != null ? 100 : 0}%`, background: runwayColor }} />
          </div>
          <p className={`text-[12.5px] mt-1.5 ${t.faint}`}>
            {burn == null ? 'Needs the last three months of books.' : burn > 0 ? `${usd(cash)} cash over ${usd(burn)} a month of net burn.` : 'Revenue covered expenses on average.'}
            {!b && <> <Link href="/app/budget" className="underline underline-offset-4">Set a budget</Link>.</>}
          </p>
        </Panel>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tile('/app/valuation', 'Valuation',
          o?.valuation?.amount != null ? usd(o.valuation.amount) : o ? 'Not run yet' : loadingTile,
          o?.valuation ? `Score ${o.valuation.score} of 100, ${niceDate(o.valuation.at)}` : 'Takes about a minute',
          o && !o.valuation ? t.warn : undefined)}
        {tile('/app/projects', 'Board',
          o ? (o.board.boards ? `${fmt(o.board.open)} open` : 'No board yet') : loadingTile,
          o ? (o.board.overdue ? `${o.board.overdue} overdue` : o.board.dueSoon ? `${o.board.dueSoon} due this week` : `${fmt(o.board.total)} cards in all`) : '',
          o && o.board.overdue ? t.down : undefined)}
        {tile('/app/documents', 'Documents',
          o ? `${fmt(o.documents.count)} ${o.documents.count === 1 ? 'file' : 'files'}` : loadingTile,
          o?.documents.last ? `Last added ${niceDate(o.documents.last.at)}` : o ? 'Nothing uploaded yet' : '')}
        {tile('/app/team', 'Team',
          o ? `${fmt(o.team.active + o.team.pending)} ${o.team.active + o.team.pending === 1 ? 'person' : 'people'}` : loadingTile,
          o ? `${o.team.pending ? `${o.team.pending} invite pending, ` : ''}${o.investors.count} ${o.investors.count === 1 ? 'investor' : 'investors'} can see it` : '')}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel className="h-full" title="Recent activity" sub="Changes made in any tab.">
          {ov.isError ? <p className={`text-[13.5px] ${t.down}`}>Could not load the activity.</p>
            : !o ? <p className={`text-[13.5px] ${t.muted}`}>Loading…</p>
            : o.activity.length === 0 ? <p className={`text-[13.5px] ${t.muted}`}>Nothing logged for this company yet. Edits in any tab show up here.</p>
            : (
              <ul>
                {o.activity.map((a, i) => (
                  <li key={i} className={`grid gap-3 py-2 border-b last:border-0 text-[13.5px] ${t.line}`} style={{ gridTemplateColumns: '92px minmax(0,1fr)' }}>
                    <time className={`text-[12.5px] tabular-nums ${t.faint}`}>{ago(a.at)}</time>
                    <span className={t.text}>{a.text}</span>
                  </li>
                ))}
              </ul>
            )}
          {o && o.activity.length > 0 && <div className="mt-3"><Btn small href="/app/activity">See all activity</Btn></div>}
        </Panel>

        <Panel className="h-full" title="Profile" sub="From the Profile tab.">
          {!o ? <p className={`text-[13.5px] ${t.muted}`}>Loading…</p> : !o.profile ? (
            <p className={`text-[13.5px] ${t.muted}`}>No business profile yet. <Link href="/app/business-profile" className="underline underline-offset-4">Fill it in</Link>.</p>
          ) : (
            <>
              <dl className="grid text-[13.5px]" style={{ gridTemplateColumns: 'minmax(96px,38%) minmax(0,1fr)' }}>
                {([
                  ['Stage', o.profile.stage],
                  ['What it does', o.profile.about],
                  ['Target market', o.profile.targetMarket],
                  ['Customers', o.profile.customers != null ? fmt(o.profile.customers) : null],
                  ['Team size', o.profile.teamSize != null ? fmt(o.profile.teamSize) : null],
                  ['Funding', o.profile.funding != null ? usd(o.profile.funding) : null],
                ] as [string, string | null][]).map(([k, v], i) => (
                  <div key={k} className="contents">
                    <dt className={`py-2 ${i ? `border-t ${t.line}` : ''} ${t.muted}`}>{k}</dt>
                    <dd className={`py-2 ${i ? `border-t ${t.line}` : ''} ${v ? t.text : t.faint} line-clamp-3`}>{v || 'Not filled in'}</dd>
                  </div>
                ))}
              </dl>
              <div className="h-1.5 mt-3 rounded-full bg-[var(--hq-well)] overflow-hidden"><div className="h-full rounded-full bg-[var(--hq-sage)]" style={{ width: `${(o.profile.filled / o.profile.of) * 100}%` }} /></div>
              <p className={`text-[12.5px] mt-1.5 ${t.faint}`}>{o.profile.filled} of {o.profile.of} fields filled in.</p>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
