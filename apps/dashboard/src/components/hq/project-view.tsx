'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { useCompanies } from '@/lib/hooks/use-companies';
import { useMoney, monthKey, monthLabel } from './use-money';
import { companyFor } from './nav';
import { useHq } from './use-hq';
import { ItemCard, RunStrip } from './today-view';
import { useTone, Mark, StatusLabel, Panel, Btn, SampleBanner, Delta, fmt, usd, pct, ago, nyTime } from './ui';
import type { HqProject } from '@/lib/hq/types';

function dayLabel(endsOn: string | null, i: number, n: number) {
  const end = endsOn ? new Date(`${endsOn}T12:00:00Z`) : new Date();
  const d = new Date(end.getTime() - (n - 1 - i) * 86_400_000);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function niceStep(v: number) {
  const e = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1e-9))));
  const f = v / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e;
}

function LineChart({ p }: { p: HqProject }) {
  const t = useTone();
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(300, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const s = p.series || [];
  const n = s.length;
  const H = 240, m = { l: 34, r: 40, t: 14, b: 28 };
  const max = Math.max(...s, 1);
  const step = Math.max(1, niceStep(max / 3));
  const ymax = Math.ceil(max / step) * step;
  const x = (i: number) => m.l + (i * (w - m.l - m.r)) / Math.max(1, n - 1);
  const y = (v: number) => H - m.b - (v * (H - m.t - m.b)) / ymax;
  const pts = s.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const ticks: number[] = [];
  for (let v = 0; v <= ymax + 1e-9; v += step) ticks.push(v);
  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const r = (e.target as SVGRectElement).ownerSVGElement!.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) - m.l) / ((w - m.l - m.r) / Math.max(1, n - 1)));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };
  return (
    <div ref={ref} className="relative">
      <svg width={w} height={H} role="img" aria-label={`${p.unit} per day for ${p.name}, last 30 days. Latest ${s[n - 1]}.`}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} stroke="currentColor" opacity={v === 0 ? 0.25 : 0.1} />
            <text x={m.l - 8} y={y(v) + 4} textAnchor="end" fontSize={12} fill="currentColor" opacity={0.6}>{v}</text>
          </g>
        ))}
        {[0, 7, 14, 21].map((i) => i < n - 4 && <text key={i} x={x(i)} y={H - 8} fontSize={12} textAnchor={i ? 'middle' : 'start'} fill="currentColor" opacity={0.6}>{dayLabel(p.seriesEndsOn, i, n)}</text>)}
        <text x={x(n - 1)} y={H - 8} fontSize={12} textAnchor="end" fill="currentColor" opacity={0.6}>{dayLabel(p.seriesEndsOn, n - 1, n)}</text>
        <path d={`M${x(0)},${y(0)} L${pts.join(' L')} L${x(n - 1)},${y(0)} Z`} fill={t.blueSoft} />
        <polyline points={pts.join(' ')} fill="none" stroke={t.blue} strokeWidth={2} strokeLinejoin="round" />
        <circle cx={x(n - 1)} cy={y(s[n - 1])} r={4.5} fill={t.blue} />
        <text x={x(n - 1) + 9} y={y(s[n - 1]) + 4} fontSize={12} fontWeight={600} fill="currentColor">{s[n - 1]}</text>
        {hover != null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={H - m.b} stroke="currentColor" opacity={0.35} />
            <circle cx={x(hover)} cy={y(s[hover])} r={4.5} fill={t.blue} />
          </>
        )}
        <rect x={m.l} y={m.t} width={w - m.l - m.r} height={H - m.t - m.b} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
      </svg>
      {hover != null && (
        <div className="absolute pointer-events-none bg-[var(--hq-ink)] text-[var(--hq-card)] text-[12.5px] rounded-lg px-2.5 py-1.5 whitespace-nowrap -translate-x-1/2 -translate-y-[130%]" style={{ left: x(hover), top: y(s[hover]) }}>
          <b className="text-[14px] mr-1.5">{s[hover]}</b>{p.unit.toLowerCase()}, {dayLabel(p.seriesEndsOn, hover, n)}
        </div>
      )}
    </div>
  );
}

const BOOK_LINKS = [
  { name: 'Financial Hub', href: '/app/financials' },
  { name: 'Budget & Forecast', href: '/app/budget' },
  { name: 'Valuation Engine', href: '/app/valuation' },
  { name: 'Business Profile', href: '/app/business-profile' },
  { name: 'Document Library', href: '/app/documents' },
  { name: 'Team Management', href: '/app/team' },
];

/** This project's company in the books: numbers plus its company pages.
 *  Opening the project makes it the Active Company, so those pages open on it. */
function BooksPanel({ p }: { p: HqProject }) {
  const t = useTone();
  const router = useRouter();
  const { companies: stored, currentCompany, setCurrentCompany } = useAppStore();
  const { data: list } = useCompanies();
  const all: any[] = Array.isArray(list) ? list : Array.isArray(stored) ? stored : [];
  const company = companyFor(all, p.companyMatch, p.name);
  const m = monthKey(0);
  const books = useMoney();
  const month = useMoney(m);
  useEffect(() => {
    if (company && currentCompany?.id !== company.id) setCurrentCompany(company);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?.id]);

  if (!all.length) return null;
  if (!company) {
    return (
      <Panel title="Books" sub="No company in your books matches this project.">
        <p className={`text-[13.5px] ${t.muted}`}>Add it from <Link className="underline underline-offset-4" href="/app/hq/money">Money</Link> with New company, using the project name.</p>
      </Panel>
    );
  }
  const row = books.data?.companies.find((c) => c.id === company.id);
  const mrow = month.data?.companies.find((c) => c.id === company.id);
  const open = (href: string) => { setCurrentCompany(company); router.push(href); };
  const cell = (label: string, v: number | undefined, sub?: string, signed = false) => (
    <div>
      <dt className={`text-[12.5px] ${t.muted}`}>{label}</dt>
      <dd className={`text-[18px] font-semibold tabular-nums mt-0.5 ${signed && (v ?? 0) < 0 ? t.down : t.text}`}>{v == null ? '–' : usd(v)}</dd>
      {sub && <dd className={`text-[12px] ${t.faint}`}>{sub}</dd>}
    </div>
  );
  return (
    <Panel title="Books" sub={`${company.name}, all time. Cash as of today.`}>
      {books.error ? (
        <p className={`text-[13.5px] ${t.down}`}>Could not load the books.</p>
      ) : (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {cell('Revenue', row?.revenue, mrow ? `${usd(mrow.revenue)} in ${monthLabel(m, true)}` : undefined)}
          {cell('Expenses', row?.expenses, mrow ? `${usd(mrow.expenses)} in ${monthLabel(m, true)}` : undefined)}
          {cell('Net', row?.profit, undefined, true)}
          {cell('Cash', row?.cashBalance)}
        </dl>
      )}
      <div className="flex gap-2 flex-wrap mt-4">{BOOK_LINKS.map((l) => <Btn key={l.href} small onClick={() => open(l.href)}>{l.name}</Btn>)}</div>
    </Panel>
  );
}

export function ProjectView({ projectKey }: { projectKey: string }) {
  const t = useTone();
  const { report, error } = useHq();
  const [table, setTable] = useState(false);
  if (!report) return <p className={`p-6 ${error ? t.down : t.muted}`}>{error || 'Loading HQ…'}</p>;
  const p = report.projects.find((x) => x.key === projectKey);
  if (!p) return <div className="p-6"><p className={t.muted}>No project called {projectKey} in the latest run.</p><p className="mt-3"><Btn href="/app/today">Back to Today</Btn></p></div>;
  const mine = report.items.filter((i) => i.project === p.key);
  const ws = p.stage === 'workshop';
  const total30 = p.series ? p.series.reduce((a, b) => a + b, 0) : null;
  const kpis: [string, string, React.ReactNode?, ('bad' | 'warn')?][] = [
    [`${p.unit}, 7 days`, fmt(p.new7), p.delta != null ? <><Delta v={p.delta} /> on the week before</> : p.prev7 != null ? `${fmt(p.prev7)} the week before` : null],
    ['Active yesterday', fmt(p.active), p.mau != null ? `${fmt(p.mau)} in 28 days` : null],
  ];
  if (ws) kpis.push(['Commits, 14 days', p.repo ? fmt(p.commits14d) : 'Not in git', p.lastCommit ? `Last ${ago(p.lastCommit).toLowerCase()}` : null]);
  else kpis.push(['Revenue, 30 days', p.revenue30d == null ? '–' : usd(p.revenue30d, p.revenue30d < 100), p.paying != null ? `${fmt(p.paying)} paying` : null]);
  if (p.retention) kpis.push([p.retention.label, pct(p.retention.value), p.retention.target != null ? `Target ${pct(p.retention.target)}` : null, p.retention.target != null && p.retention.value < p.retention.target ? 'bad' : undefined]);
  else if (!ws) kpis.push(['Commits, 14 days', p.repo ? fmt(p.commits14d) : 'Not in git', p.lastCommit ? `Last ${ago(p.lastCommit).toLowerCase()}` : null]);

  return (
    <div className="max-w-[1260px]">
      <RunStrip />
      <SampleBanner show={!!report.sample} />
      <div className="flex justify-between items-end gap-5 flex-wrap pt-4 pb-5">
        <div>
          <p className={`text-[13.5px] ${t.muted}`}><Link href="/app/today" className="underline underline-offset-4">Today</Link> / {p.group === 'workshop' ? 'In the workshop' : p.group === 'live' ? 'Live' : 'Quiet'}</p>
          <h1 className={`font-serif italic text-[44px] sm:text-[50px] leading-none mt-1 ${t.text}`}>{p.name}</h1>
          <div className={`flex gap-3.5 flex-wrap items-center text-[14px] mt-2 ${t.muted}`}><StatusLabel status={p.status} /><span>{p.what}</span>{p.site && <span>{p.site.replace(/^https?:\/\//, '')}</span>}</div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {p.site && <Btn href={p.site}>Open the site</Btn>}
          {p.admin[0] && <Btn href={p.admin[0].url}>Open its admin</Btn>}
        </div>
      </div>

      <section className={`border rounded-2xl px-5 py-4 ${t.card}`}>
        <p className={`text-[17px] leading-relaxed max-w-[68ch] ${t.text}`}>{p.take || p.line}</p>
        <p className={`text-[12.5px] mt-2 ${t.faint}`}>From the briefing written {nyTime(report.runAt)}.</p>
      </section>

      <section className={`grid grid-cols-2 lg:grid-cols-4 border rounded-2xl mt-4 ${t.card}`}>
        {kpis.map(([l, v, sub, tone]) => (
          <div key={l} className={`px-5 py-4 border-b lg:border-b-0 lg:border-r last:border-0 ${t.line}`}>
            <div className={`text-[13px] ${t.muted}`}>{l}</div>
            <div className={`text-[26px] font-semibold leading-tight mt-1 tabular-nums ${tone === 'bad' ? t.down : t.text}`}>{v}</div>
            {sub && <div className={`text-[12.5px] mt-1 ${t.muted}`}>{sub}</div>}
          </div>
        ))}
      </section>

      {mine.length > 0 && (
        <section className="mt-5">
          <h2 className={`text-[15px] font-semibold mb-3 ${t.text}`}>What the agent flagged here</h2>
          <ol className="grid gap-3 lg:grid-cols-2">{mine.map((it) => <ItemCard key={it.id} it={it} report={report} compact />)}</ol>
        </section>
      )}

      <div className="grid gap-5 mt-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-start">
        <Panel
          title={`${p.unit} per day, last 30 days`}
          sub={total30 == null ? (p.data === 'no-login' ? 'No database login yet. See Engine room.' : 'No daily numbers this run.') : `${fmt(total30)} in total, ${fmt(p.new7)} in the last 7 days.`}
          right={p.series && total30 ? <Btn small onClick={() => setTable(!table)}>{table ? 'Show as chart' : 'Show as table'}</Btn> : undefined}
        >
          {!p.series ? null : total30 === 0 ? (
            <p className={`text-[13.5px] rounded-xl px-4 py-3 ${t.well} ${t.muted}`}>No {p.unit.toLowerCase()} in the last 30 days. The chart comes back with the first one.</p>
          ) : table ? (
            <div className="columns-2 sm:columns-3 gap-6 text-[13px]">
              {p.series.map((v, i) => <div key={i} className={`flex justify-between py-1 border-b break-inside-avoid ${t.line}`}><span className={t.muted}>{dayLabel(p.seriesEndsOn, i, p.series!.length)}</span><span className="tabular-nums">{v}</span></div>)}
            </div>
          ) : <div className={t.text}><LineChart p={p} /></div>}
        </Panel>

        <div className="grid gap-5">
          <BooksPanel p={p} />
          <Panel title="Is it working">
            {p.health.length ? (
              <ul>
                {p.health.map((h) => (
                  <li key={h.key} className={`grid gap-2 py-2 border-b last:border-0 text-[13.5px] ${t.line}`} style={{ gridTemplateColumns: '14px 130px minmax(0,1fr)' }}>
                    <Mark kind={h.state} className="mt-1.5" /><span className={t.muted}>{h.label}</span><span className={t.text}>{h.detail}</span>
                  </li>
                ))}
              </ul>
            ) : <p className={`text-[13.5px] ${t.muted}`}>No checks for this project yet.</p>}
          </Panel>
          {(p.facts.length > 0 || p.admin.length > 0) && (
            <Panel title="Go deeper" sub="Straight into the pages you already have.">
              {p.facts.length > 0 && (
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[13.5px] mb-3">
                  {p.facts.map(([k, v]) => <div key={k} className="contents"><dt className={t.muted}>{k}</dt><dd className={`text-right font-semibold ${t.text}`}>{/T\d\d:/.test(v) ? ago(v) : v}</dd></div>)}
                </dl>
              )}
              <div className="flex gap-2 flex-wrap">{p.admin.map((a) => <Btn key={a.url} small href={a.url}>{a.label}</Btn>)}</div>
            </Panel>
          )}
          {p.notes.length > 0 && (
            <details className={`text-[12.5px] ${t.muted}`}>
              <summary className="cursor-pointer">Collection notes ({p.notes.length})</summary>
              <ul className="mt-2 list-disc pl-5">{p.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
