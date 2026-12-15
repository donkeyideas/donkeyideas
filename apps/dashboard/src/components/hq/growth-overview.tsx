'use client';

// Growth, Overview tab: new users per day, where every number comes from, and
// one row per project with every source side by side.
import { useState } from 'react';
import Link from 'next/link';
import { useHq } from './use-hq';
import { useTone, Panel, Btn, fmt, nyTime } from './ui';
import { useCompanyList } from './company-frame';
import { companyFor } from './nav';
import { useGrowthRange, useGa, useStores, useSearch, newUsers, downloadsFor, ratingFor } from './growth-data';
import type { HqProject } from '@/lib/hq/types';

const COLORS = ['var(--hq-blue)', 'var(--hq-terra)', 'var(--hq-sage)', 'var(--hq-taupe)'];

function dayLabel(endsOn: string | null, back: number) {
  if (!endsOn) return '';
  const d = new Date(endsOn + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - back);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** New users per day, stacked: the three biggest projects, then everything else. */
function UsersChart({ projects }: { projects: HqProject[] }) {
  const t = useTone();
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const withSeries = projects.filter((p) => p.series && p.series.length).sort((a, b) => b.series!.reduce((x, y) => x + y, 0) - a.series!.reduce((x, y) => x + y, 0));
  if (!withSeries.length) return <p className={`text-[13.5px] ${t.muted}`}>No daily numbers in the last run.</p>;
  const n = Math.max(...withSeries.map((p) => p.series!.length));
  const top = withSeries.slice(0, 3);
  const rest = withSeries.slice(3);
  const series = [
    ...top.map((p, i) => ({ name: p.name, color: COLORS[i], v: p.series! })),
    ...(rest.length ? [{ name: 'Everything else', color: COLORS[3], v: Array.from({ length: n }, (_, i) => rest.reduce((a, p) => a + (p.series![i] || 0), 0)) }] : []),
  ].filter((s) => s.v.some((x) => x > 0));
  const endsOn = withSeries[0].seriesEndsOn;
  const totals = Array.from({ length: n }, (_, i) => series.reduce((a, s) => a + (s.v[i] || 0), 0));
  const W = 640, H = 250, L = 34, B = 24, T = 8;
  const maxV = Math.max(1, ...totals);
  const step = maxV <= 5 ? 1 : maxV <= 20 ? 5 : maxV <= 50 ? 10 : maxV <= 100 ? 25 : Math.ceil(maxV / 4 / 50) * 50;
  const top$ = Math.ceil(maxV / step) * step;
  const y = (v: number) => T + (H - T - B) * (1 - v / top$);
  const slot = (W - L) / n;
  const bw = Math.max(2, slot - 2);
  const ticks: number[] = [];
  for (let v = 0; v <= top$; v += step) ticks.push(v);
  const legend = (
    <div className={`flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] ${t.muted}`}>
      {series.map((s) => <span key={s.name} className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-[3px]" style={{ background: s.color }} />{s.name}</span>)}
    </div>
  );
  return (
    <Panel className="h-full" title={`New users per day, last ${n} days`} sub={`${fmt(totals.reduce((a, b) => a + b, 0))} across every project. Counted the same way as Today and the project pages.`}
      right={<Btn small onClick={() => setTable(!table)}>{table ? 'Show as chart' : 'Show as table'}</Btn>}>
      {table ? (
        <div className="max-h-[300px] overflow-y-auto">
          <table className="w-full text-[13px]">
            <thead><tr className={t.muted}><th className="text-left font-medium pb-2">Day</th>{series.map((s) => <th key={s.name} className="text-right font-medium pb-2">{s.name}</th>)}<th className="text-right font-medium pb-2">All</th></tr></thead>
            <tbody>{totals.map((tot, i) => (
              <tr key={i} className={`border-t ${t.line}`}><td className="py-1.5">{dayLabel(endsOn, n - 1 - i)}</td>{series.map((s) => <td key={s.name} className="py-1.5 text-right tabular-nums">{s.v[i] || 0}</td>)}<td className="py-1.5 text-right tabular-nums font-semibold">{tot}</td></tr>
            )).reverse()}</tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="New users per day by project" onMouseLeave={() => setHover(null)}>
            {ticks.map((v) => (
              <g key={v}><line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="var(--hq-line)" /><text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11.5" fill="var(--hq-muted)">{v}</text></g>
            ))}
            {totals.map((_, i) => {
              let acc = 0;
              const x = L + i * slot + 1;
              const filled = series.map((s, j) => ({ j, v: s.v[i] || 0 })).filter((z) => z.v > 0);
              return (
                <g key={i} opacity={hover == null || hover === i ? 1 : 0.5}>
                  <rect x={L + i * slot} y={T} width={slot} height={H - T - B} fill="transparent" onMouseEnter={() => setHover(i)} />
                  {filled.map(({ j, v }, k) => {
                    const yTop = y(acc + v), yBot = y(acc);
                    acc += v;
                    const last = k === filled.length - 1;
                    return <rect key={j} x={x} y={yTop + (last ? 0 : 1)} width={bw} height={Math.max(1, yBot - yTop - (last ? 0 : 1))} rx={last ? 3 : 0} fill={series[j].color} pointerEvents="none" />;
                  })}
                  {(n - 1 - i) % 7 === 0 && <text x={x + bw / 2} y={H - 7} textAnchor="middle" fontSize="11.5" fill="var(--hq-muted)">{dayLabel(endsOn, n - 1 - i)}</text>}
                </g>
              );
            })}
          </svg>
          {hover != null && (
            <div className={`absolute top-1 pointer-events-none border rounded-xl px-3 py-2 text-[12.5px] shadow-[var(--hq-shadow)] bg-[var(--hq-card)] ${t.line}`} style={{ left: `${Math.min(72, ((hover + 0.5) / n) * 100)}%` }}>
              <div className={`font-semibold ${t.text}`}>{dayLabel(endsOn, n - 1 - hover)}: {totals[hover]}</div>
              {series.map((s) => <div key={s.name} className={`tabular-nums ${t.muted}`}>{s.name} <b className={t.text}>{s.v[hover] || 0}</b></div>)}
            </div>
          )}
          <div className="mt-2">{legend}</div>
        </div>
      )}
    </Panel>
  );
}

export function GrowthOverview() {
  const t = useTone();
  const { report, error } = useHq();
  const [range] = useGrowthRange();
  const ga = useGa(range);
  const stores = useStores(range);
  const search = useSearch(range);
  const { companies } = useCompanyList();
  if (!report) return <p className={error ? t.down : t.muted}>{error || 'Loading HQ…'}</p>;

  const gaCompany = (id: string | undefined) => (id ? ga.data?.companies.find((c) => c.id === id) : undefined);
  const rows = report.projects.map((p) => {
    const c = companyFor(companies, p.companyMatch, p.name);
    const g = gaCompany(c?.id);
    return {
      p,
      visitors: g?.data ? g.data.totalUsers : null,
      gaState: !c ? 'no company' : !g ? (ga.isLoading ? 'loading' : 'none') : !g.connected ? 'no ga' : g.error ? 'error' : 'ok',
      users: newUsers(p, range),
      active: p.mau,
      downloads: c ? downloadsFor(stores.data, c.id) : null,
      rating: c ? ratingFor(stores.data, c.id) : null,
    };
  }).sort((a, b) => (b.users || 0) - (a.users || 0) || (b.visitors || 0) - (a.visitors || 0));
  const sum = (k: 'visitors' | 'users' | 'active' | 'downloads') => rows.reduce((a, r) => a + (r[k] || 0), 0);
  const usersTotal = sum('users');

  const gaMissing = ga.data?.companies.filter((c) => !c.connected).map((c) => c.name) || [];
  const gaErrors = ga.data?.companies.filter((c) => c.connected && c.error) || [];
  const storeErr = [...(stores.data?.ios?.companies || []), ...(stores.data?.play?.companies || [])].find((c) => c.connected && c.error)?.error;
  const admob = report.projects.flatMap((p) => p.health.filter((h) => h.key === 'admob').map((h) => ({ p, h })))[0];
  const toneOf = (s: string) => (s === 'ok' ? t.up : s === 'bad' ? t.down : s === 'warn' ? t.warn : t.muted);

  const sources: [string, React.ReactNode][] = [
    ['Web traffic', ga.isLoading ? 'Checking Google Analytics…' : !ga.data ? <span className={t.down}>Google Analytics did not answer.</span> : (
      <>
        <span className={ga.data.connectedCompanies === ga.data.totalCompanies ? t.up : t.text}>{ga.data.connectedCompanies} of {ga.data.totalCompanies} sites</span> send Google Analytics.
        {gaMissing.length > 0 && <> No property ID yet: {gaMissing.slice(0, 5).join(', ')}{gaMissing.length > 5 ? ` and ${gaMissing.length - 5} more` : ''}. Add it in each company&apos;s Profile tab.</>}
        {gaErrors.length > 0 && <span className={t.down}> {gaErrors.length} answered with an error: {gaErrors[0].error}</span>}
      </>
    )],
    ['Users', <>HQ&apos;s own counters, {report.coverage.withData} of {report.coverage.projects} projects. <span className={t.up}>Last run {nyTime(report.runAt)}</span>.</>],
    ['App stores', stores.isLoading ? 'Checking the stores…' : (
      <>
        {stores.data?.ios ? `${stores.data.ios.connectedCompanies} on the App Store` : <span className={t.down}>App Store did not answer</span>}, {stores.data?.play ? `${stores.data.play.connectedCompanies} on Google Play` : <span className={t.down}>Google Play did not answer</span>}.
        {storeErr && <span className={t.down}> {storeErr}</span>}
      </>
    )],
    ['Search', search.isLoading ? 'Checking Search Console…' : search.data?.ok ? 'Search Console for donkeyideas.com.' : <span className={t.down}>Search Console did not answer{search.data?.error ? `: ${search.data.error}` : '.'}</span>],
    ...(admob ? [['Ad revenue', <><span className={toneOf(admob.h.state)}>{admob.h.detail}</span>. See <Link className="underline underline-offset-4" href={`/app/hq/p/${admob.p.key}`}>{admob.p.name}</Link>.</>] as [string, React.ReactNode]] : []),
  ];

  const num = (v: number | null, empty = '–') => (v == null ? <span className={t.faint}>{empty}</span> : fmt(v));
  const visitorsCell = (r: (typeof rows)[number]) => r.visitors != null ? fmt(r.visitors)
    : <span className={r.gaState === 'error' ? t.down : t.faint}>{r.gaState === 'no ga' ? 'No GA' : r.gaState === 'error' ? 'Error' : r.gaState === 'loading' ? '…' : '–'}</span>;

  return (
    <div className="grid gap-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <UsersChart projects={report.projects} />
        <Panel className="h-full" title="Where these numbers come from" sub="Checked when the page opens.">
          <dl className="grid text-[13.5px]" style={{ gridTemplateColumns: 'minmax(84px,30%) minmax(0,1fr)' }}>
            {sources.map(([k, v], i) => (
              <div key={k} className="contents">
                <dt className={`py-2 ${i ? `border-t ${t.line}` : ''} ${t.muted}`}>{k}</dt>
                <dd className={`py-2 ${i ? `border-t ${t.line}` : ''} ${t.text}`}>{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <Panel title="By project" sub={`Last ${range} days. One row per project, every source side by side. Active is the last 28 days.`}>
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px]">
            <thead>
              <tr className={t.muted}>
                <th className="text-left font-medium pb-2">Project</th>
                <th className="text-right font-medium pb-2">Visitors</th>
                <th className="text-right font-medium pb-2">New users</th>
                <th className="text-right font-medium pb-2">Active, 28 days</th>
                <th className="text-right font-medium pb-2">Downloads</th>
                <th className="text-right font-medium pb-2">Store rating</th>
                <th className="text-left font-medium pb-2 pl-5 w-[18%]">Share of new users</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.p.key} className={`border-t ${t.line}`}>
                  <td className="py-2"><Link href={`/app/hq/p/${r.p.key}`} className={`hover:underline underline-offset-4 ${t.text}`}>{r.p.name}</Link></td>
                  <td className="py-2 text-right tabular-nums">{visitorsCell(r)}</td>
                  <td className="py-2 text-right tabular-nums">{num(r.users)}</td>
                  <td className="py-2 text-right tabular-nums">{num(r.active)}</td>
                  <td className="py-2 text-right tabular-nums">{num(r.downloads)}</td>
                  <td className="py-2 text-right tabular-nums">{r.rating != null ? r.rating.toFixed(1) : <span className={t.faint}>–</span>}</td>
                  <td className="py-2 pl-5">
                    <div className="h-1.5 rounded-full bg-[var(--hq-well)] overflow-hidden"><div className="h-full rounded-full bg-[var(--hq-blue)]" style={{ width: `${usersTotal ? ((r.users || 0) / usersTotal) * 100 : 0}%` }} /></div>
                  </td>
                </tr>
              ))}
              <tr className="border-t border-[var(--hq-line-strong)] font-semibold">
                <td className="py-2">All projects</td>
                <td className="py-2 text-right tabular-nums">{fmt(sum('visitors'))}</td>
                <td className="py-2 text-right tabular-nums">{fmt(usersTotal)}</td>
                <td className="py-2 text-right tabular-nums">{fmt(sum('active'))}</td>
                <td className="py-2 text-right tabular-nums">{fmt(sum('downloads'))}</td>
                <td /><td />
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
