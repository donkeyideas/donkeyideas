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
import { useTone, Mark, StatusLabel, Panel, Btn, SampleBanner, fmt, usd, ago, nyTime } from './ui';
import { TileGrid, TileCard, projectTiles, type Tile } from './fill';
import type { HqProject, HqReport } from '@/lib/hq/types';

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

/** This project's company in the books, if there is one. */
function useBooksCompany(p: HqProject) {
  const { companies: stored, currentCompany, setCurrentCompany } = useAppStore();
  const { data: list } = useCompanies();
  const all: any[] = Array.isArray(list) ? list : Array.isArray(stored) ? stored : [];
  const company = companyFor(all, p.companyMatch, p.name);
  // Opening the project makes it the Active Company, so the company pages open on it.
  useEffect(() => {
    if (company && currentCompany?.id !== company.id) setCurrentCompany(company);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?.id]);
  return { company, loaded: all.length > 0, setCurrentCompany };
}

function BooksPanel({ company, setCurrentCompany, className = '' }: { company: any; setCurrentCompany: (c: any) => void; className?: string }) {
  const t = useTone();
  const router = useRouter();
  const m = monthKey(0);
  const books = useMoney();
  const month = useMoney(m);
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
    <Panel title="Books" sub={`${company.name}, all time. Cash as of today.`} className={className}>
      {books.error ? (
        <p className={`text-[13.5px] ${t.down}`}>Could not load the books.</p>
      ) : (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {cell('Revenue', row?.revenue, mrow ? `${usd(mrow.revenue)} in ${monthLabel(m, true)}` : undefined)}
          {cell('Expenses', row?.expenses, mrow ? `${usd(mrow.expenses)} in ${monthLabel(m, true)}` : undefined)}
          {cell('Net', row?.profit, mrow ? `${usd(mrow.profit)} in ${monthLabel(m, true)}` : undefined, true)}
          {cell('Cash', row?.cashBalance, row ? `${fmt(row.transactionCount)} entries in the books` : undefined)}
        </dl>
      )}
      <div className="flex gap-2 flex-wrap mt-4">{BOOK_LINKS.map((l) => <Btn key={l.href} small onClick={() => open(l.href)}>{l.name}</Btn>)}</div>
    </Panel>
  );
}

function HealthPanel({ p, wide, className = '' }: { p: HqProject; wide: boolean; className?: string }) {
  const t = useTone();
  return (
    <Panel title="Is it working" className={className}>
      <ul className={wide ? 'grid lg:grid-cols-2 lg:gap-x-8' : ''}>
        {p.health.map((h) => (
          <li key={h.key} className={`grid gap-2 py-2 border-b text-[13.5px] ${t.line} ${wide ? '' : 'last:border-0'}`} style={{ gridTemplateColumns: '14px 130px minmax(0,1fr)' }}>
            <Mark kind={h.state} className="mt-1.5" /><span className={t.muted}>{h.label}</span><span className={t.text}>{h.detail}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function ActivityPanel({ events, report, className = '' }: { events: HqReport['feed']; report: HqReport; className?: string }) {
  const t = useTone();
  return (
    <Panel title="Recent activity" sub="Deploys, failures and milestones from the last run." className={className}>
      <ul>
        {events.slice(0, 8).map((f, i) => (
          <li key={i} className={`grid gap-2 py-2 border-b last:border-0 text-[13.5px] ${t.line}`} style={{ gridTemplateColumns: '92px 14px minmax(0,1fr)' }}>
            <time className={`text-[12.5px] tabular-nums ${t.faint}`}>{ago(f.at)}</time>
            {f.tone === 'neutral' ? <span /> : <Mark kind={f.tone === 'bad' ? 'bad' : f.tone === 'warn' ? 'warn' : 'ok'} className="mt-1.5" />}
            <span className={t.text}>{f.text}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function ProjectView({ projectKey }: { projectKey: string }) {
  const t = useTone();
  const { report, error } = useHq();
  const [table, setTable] = useState(false);
  const p = report?.projects.find((x) => x.key === projectKey);
  const books = useBooksCompany(p || ({ name: projectKey } as HqProject));
  if (!report) return <p className={`p-6 ${error ? t.down : t.muted}`}>{error || 'Loading HQ…'}</p>;
  if (!p) return <div className="p-6"><p className={t.muted}>No project called {projectKey} in the latest run.</p><p className="mt-3"><Btn href="/app/today">Back to Today</Btn></p></div>;
  const mine = report.items.filter((i) => i.project === p.key);
  const events = report.feed.filter((f) => f.project === p.key);
  const total30 = p.series ? p.series.reduce((a, b) => a + b, 0) : null;

  // Every number we have, best first. Each slot below takes from the front,
  // so nothing shows twice and no grid is left with a hole.
  const pool: Tile[] = projectTiles(p);
  const take = (n: number) => pool.splice(0, Math.max(0, n));
  const top = take(4);
  const flagFill = mine.length % 2 === 1 && pool.length >= 2 ? take(Math.min(6, pool.length - (pool.length % 2))) : [];
  const hasChart = !!p.series && (total30 || 0) > 0;
  const company = books.company;
  const sideFill = hasChart !== !!company && pool.length >= 2 ? take(Math.min(hasChart ? 8 : 6, pool.length - (pool.length % 2))) : [];
  const rest = pool;
  const hasHealth = p.health.length > 0;
  const hasEvents = events.length > 0;

  const chart = (
    <Panel
      className="h-full"
      title={`${p.unit} per day, last 30 days`}
      sub={`${fmt(total30)} in total, ${fmt(p.new7)} in the last 7 days.`}
      right={<Btn small onClick={() => setTable(!table)}>{table ? 'Show as chart' : 'Show as table'}</Btn>}
    >
      {table ? (
        <div className="columns-2 sm:columns-3 gap-6 text-[13px]">
          {p.series!.map((v, i) => <div key={i} className={`flex justify-between py-1 border-b break-inside-avoid ${t.line}`}><span className={t.muted}>{dayLabel(p.seriesEndsOn, i, p.series!.length)}</span><span className="tabular-nums">{v}</span></div>)}
        </div>
      ) : <div className={t.text}><LineChart p={p} /></div>}
    </Panel>
  );
  const notes: React.ReactNode[] = [];
  if (!hasChart) notes.push(p.series ? `No ${p.unit.toLowerCase()} in the last 30 days, so there is no chart.` : p.data === 'no-login' ? 'No database login yet, so there are no daily numbers. See Engine room.' : 'No daily numbers this run.');
  if (books.loaded && !company) notes.push(<>No company in your books matches this project. Add it from <Link className="underline underline-offset-4" href="/app/hq/money">Money</Link> with New company.</>);
  if (!hasHealth) notes.push('No site or job checks for this project yet.');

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
        <div className="flex gap-2 flex-wrap justify-end">
          {p.site && <Btn href={p.site}>Open the site</Btn>}
          {p.admin.map((a, i) => <Btn key={a.url} href={a.url}>{i === 0 && p.admin.length === 1 ? 'Open its admin' : a.label}</Btn>)}
        </div>
      </div>

      <section className={`border rounded-2xl px-5 py-4 ${t.card}`}>
        <p className={`text-[17px] leading-relaxed max-w-[68ch] ${t.text}`}>{p.take || p.line}</p>
        <p className={`text-[12.5px] mt-2 ${t.faint}`}>From the briefing written {nyTime(report.runAt)}.</p>
      </section>

      <TileGrid tiles={top} big label="Headline numbers" className="mt-4" />

      {mine.length > 0 && (
        <section className="mt-5">
          <h2 className={`text-[15px] font-semibold mb-3 ${t.text}`}>What the agent flagged here</h2>
          <ol className="grid gap-3 lg:grid-cols-2">
            {mine.map((it, i) => <ItemCard key={it.id} it={it} report={report} compact className={i === mine.length - 1 && mine.length % 2 === 1 && !flagFill.length ? 'lg:col-span-2' : ''} />)}
            {flagFill.length > 0 && <li className="list-none flex"><TileCard className="flex-1" title="More numbers" sub="Measured in the last run." tiles={flagFill} /></li>}
          </ol>
        </section>
      )}

      {(hasChart || company) && (
        <div className={`grid gap-5 mt-5 ${hasChart && (company || sideFill.length) ? 'lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]' : company && sideFill.length ? 'lg:grid-cols-2' : ''}`}>
          {hasChart && chart}
          {company && <BooksPanel company={company} setCurrentCompany={books.setCurrentCompany} className="h-full" />}
          {sideFill.length > 0 && <TileCard title="More numbers" sub="Measured in the last run." tiles={sideFill} className="h-full" />}
        </div>
      )}

      {rest.length > 0 && <TileGrid tiles={rest} fit label="More numbers" className="mt-5" />}

      {(hasHealth || hasEvents) && (
        <div className={`grid gap-5 mt-5 ${hasHealth && hasEvents ? 'lg:grid-cols-2' : ''}`}>
          {hasHealth && <HealthPanel p={p} wide={!hasEvents} className="h-full" />}
          {hasEvents && <ActivityPanel events={events} report={report} className="h-full" />}
        </div>
      )}

      {(notes.length > 0 || p.notes.length > 0) && (
        <div className={`mt-5 text-[12.5px] ${t.muted}`}>
          {notes.map((n, i) => <p key={i} className="mt-1">{n}</p>)}
          {p.notes.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer">Collection notes ({p.notes.length})</summary>
              <ul className="mt-2 list-disc pl-5">{p.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
