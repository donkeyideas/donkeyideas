'use client';

import Link from 'next/link';
import { useHq, itemHidden } from './use-hq';
import { TileCard, portfolioTiles, SLOT_SPAN } from './fill';
import { useTone, Mark, StatusLabel, Sparkline, Panel, Btn, Facts, SampleBanner, Delta, fmt, usd, ago, nyTime, nyDay, projectName, STATUS } from './ui';
import type { HqItem, HqProject, HqReport } from '@/lib/hq/types';
import { useMoney, monthKey, monthLabel } from './use-money';
import { useConnections } from './use-connections';

const ORDER = { needs: 0, watch: 1, healthy: 2, quiet: 3, building: 4 } as const;
const HEAD = ['Nothing needs', 'One thing needs', 'Two things need', 'Three things need'];

export function RunStrip() {
  const t = useTone();
  const { report, running, runNow, error } = useHq();
  const { data: live } = useConnections();
  const answering = live ? live.checks.filter((c) => c.state === 'ok').length : 0;
  const stale = !!report && !report.sample && !!live && answering > report.coverage.withData;
  return (
    <div className="flex items-center justify-end gap-3 flex-wrap text-[12.5px]">
      {error && <span className={t.down}>Run failed: {error}</span>}
      {stale && !running && (
        <span className={`font-semibold ${t.text}`}>
          {answering} databases answer now, {report!.coverage.withData} at the last run. Run the agent to read them.
        </span>
      )}
      {report && !report.sample && !stale && <span className={t.muted}>Agent last ran {nyTime(report.runAt)}{report.run.model ? '' : ', without the model'}</span>}
      <Btn onClick={runNow} disabled={running} primary={stale}>{running ? 'Running, about 2 minutes' : 'Run the agent now'}</Btn>
    </div>
  );
}

export function ItemCard({ it, report, compact = false, className = '' }: { it: HqItem; report: HqReport; compact?: boolean; className?: string }) {
  const t = useTone();
  const { states, act } = useHq();
  const hidden = itemHidden(states, it.id);
  const tone = it.tone === 'broken' ? 'Broken' : it.tone === 'warning' ? 'Warning' : 'Good';
  return (
    <li className={`border rounded-2xl p-5 flex flex-col ${t.card} ${hidden ? 'opacity-60' : ''} ${className}`}>
      <div className={`flex items-center gap-2.5 text-[13px] ${t.muted}`}>
        {it.rank && !compact && <span className={`font-serif italic text-[32px] leading-none ${t.text}`}>{it.rank}</span>}
        <Mark kind={it.tone} />
        <span>
          {tone} on{' '}
          {it.project === 'portfolio' ? 'the portfolio' : <Link className="font-semibold underline underline-offset-4 decoration-current/30 hover:decoration-current" href={`/app/hq/p/${it.project}`}>{projectName(report.projects, it.project)}</Link>}
          {it.reopened && <b className={`ml-2 ${t.down}`}>Still happening</b>}
        </span>
      </div>
      <h3 className={`text-[17px] font-semibold leading-snug mt-3 ${t.text} ${hidden === 'done' ? 'line-through' : ''}`}>{it.title}</h3>
      <p className={`text-[14px] mt-2 ${t.muted}`}>{it.body}</p>
      <Facts facts={it.facts} />
      {it.action && <p className={`text-[14px] mt-3 ${t.text}`}>{it.action} {it.effort && <span className={t.muted}>{it.effort}.</span>}</p>}
      {hidden && <p className={`text-[13px] font-semibold mt-2 ${t.up}`}>{hidden === 'done' ? 'Marked done. The next run checks that it stopped.' : 'Snoozed until tomorrow morning.'}</p>}
      {it.tone !== 'good' && (
        <div className="flex gap-2 flex-wrap mt-auto pt-4">
          {it.link && <Btn small href={it.link}>Open it</Btn>}
          {hidden ? <Btn small onClick={() => act(it.id, 'undo')}>Undo</Btn> : (
            <>
              <Btn small primary onClick={() => act(it.id, 'done')}>Mark done</Btn>
              <Btn small onClick={() => act(it.id, 'snooze')}>Snooze a day</Btn>
            </>
          )}
        </div>
      )}
    </li>
  );
}

function Kpi({ label, value, sub, children }: { label: string; value: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  const t = useTone();
  return (
    <div className={`px-5 py-4 border-b lg:border-b-0 lg:border-r last:border-0 ${t.line}`}>
      <div className={`text-[13px] ${t.muted}`}>{label}</div>
      <div className={`text-[26px] font-semibold leading-tight mt-1 tabular-nums ${t.text}`}>{value}</div>
      {sub && <div className={`text-[12.5px] mt-1 ${t.muted}`}>{sub}</div>}
      {children}
    </div>
  );
}

export function ProjectsTable({ report }: { report: HqReport }) {
  const t = useTone();
  const rows = [...report.projects].sort((a, b) => ORDER[a.status] - ORDER[b.status] || (b.new7 || 0) - (a.new7 || 0) || (b.commits14d || 0) - (a.commits14d || 0));
  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="w-full text-[13.5px] border-collapse">
        <thead>
          <tr className={`${t.muted} text-left`}>
            {['Project', 'Status', 'New, 7 days', '30 days', 'Active', 'Revenue, 30 days', 'Last commit', 'The agent says'].map((h, i) => (
              <th key={h} className={`font-medium py-2 px-2.5 border-b whitespace-nowrap ${t.line} ${i === 2 || i === 4 || i === 5 ? 'text-right' : ''} ${i === 3 || i >= 4 ? 'hidden md:table-cell' : ''} ${i === 6 ? 'hidden xl:table-cell' : ''}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.key} className={`${t.hover}`}>
              <td className={`py-2.5 px-2.5 border-b ${t.line}`}>
                <Link href={`/app/hq/p/${p.key}`} className={`font-semibold whitespace-nowrap underline underline-offset-4 decoration-current/25 hover:decoration-current ${t.text}`}>{p.name}</Link>
                <span className={`block text-[12px] ${t.faint}`}>{p.kind}</span>
                <span className={`block md:hidden text-[12.5px] mt-0.5 ${t.muted}`}>{p.line}</span>
              </td>
              <td className={`py-2.5 px-2.5 border-b ${t.line}`}><StatusLabel status={p.status} /></td>
              <td className={`py-2.5 px-2.5 border-b text-right tabular-nums whitespace-nowrap ${t.line} ${t.text}`}>
                {p.new7 == null ? <span className={t.faint}>–</span> : <>{fmt(p.new7)} {p.delta != null && <span className="text-[12px]"><Delta v={p.delta} /></span>}</>}
              </td>
              <td className={`py-2.5 px-2.5 border-b hidden md:table-cell ${t.line}`}>{p.series ? <Sparkline values={p.series} /> : <span className={t.faint}>{p.data === 'no-login' ? 'No login yet' : '–'}</span>}</td>
              <td className={`py-2.5 px-2.5 border-b text-right tabular-nums hidden md:table-cell ${t.line} ${t.text}`}>{fmt(p.active)}</td>
              <td className={`py-2.5 px-2.5 border-b text-right tabular-nums hidden md:table-cell ${t.line} ${t.text}`}>{p.revenue30d == null ? <span className={t.faint}>–</span> : usd(p.revenue30d)}</td>
              <td className={`py-2.5 px-2.5 border-b hidden xl:table-cell whitespace-nowrap ${t.line} ${t.muted}`}>{p.repo ? ago(p.lastCommit) : 'Not in git'}</td>
              <td className={`py-2.5 px-2.5 border-b hidden md:table-cell min-w-[200px] ${t.line} ${t.muted}`}>{p.line}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WorkVsUsers({ report }: { report: HqReport }) {
  const t = useTone();
  const ps = report.projects.filter((p) => (p.commits14d || 0) > 0 || (p.active || 0) > 0);
  const commits = ps.reduce((s, p) => s + (p.commits14d || 0), 0);
  const users = ps.reduce((s, p) => s + (p.active || 0), 0);
  if (!commits && !users) return null;
  const rows = ps.map((p) => ({ p, w: commits ? ((p.commits14d || 0) / commits) * 100 : 0, u: users ? ((p.active || 0) / users) * 100 : 0 })).sort((a, b) => b.w - a.w || b.u - a.u);
  const mx = Math.max(...rows.map((r) => Math.max(r.w, r.u)), 1);
  const untracked = report.projects.filter((p) => !p.repo && p.stage === 'workshop').map((p) => p.name);
  return (
    <Panel title="Where the work went, and where the users are" sub="Commits in the last 14 days against yesterday's active users, each as a share of the portfolio.">
      <div className="grid items-center gap-x-2 gap-y-2 text-[13px]" style={{ gridTemplateColumns: '40px minmax(0,1fr) 140px minmax(0,1fr) 40px' }} role="group" aria-label="Share of commits and of active users by project. Values are printed beside each bar.">
        <div /><div className={`text-right text-[12.5px] ${t.muted}`}>Your commits</div><div /><div className={`text-[12.5px] ${t.muted}`}>Active users</div><div />
        {rows.map(({ p, w, u }) => (
          <div key={p.key} className="contents">
            <div className={`text-right tabular-nums ${t.muted}`}>{Math.round(w)}%</div>
            <div className="flex justify-end h-3"><div className="h-3 rounded-l" style={{ width: `${(w / mx) * 100}%`, background: t.taupe }} /></div>
            <div className={`text-center truncate ${t.text}`}>{p.name}</div>
            <div className="h-3"><div className="h-3 rounded-r" style={{ width: `${(u / mx) * 100}%`, background: t.blue }} /></div>
            <div className={`tabular-nums ${t.muted}`}>{Math.round(u)}%</div>
          </div>
        ))}
      </div>
      {untracked.length > 0 && <p className={`text-[12.5px] mt-3 ${t.faint}`}>{untracked.join(', ')} {untracked.length === 1 ? 'is' : 'are'} not in git, so {untracked.length === 1 ? 'its' : 'their'} work is not counted here.</p>}
    </Panel>
  );
}

function Feed({ report }: { report: HqReport }) {
  const t = useTone();
  if (!report.feed.length) return null;
  return (
    <Panel title="Recent activity" sub="Deploys, failures and milestones across all projects.">
      <ul>
        {report.feed.slice(0, 12).map((f, i) => (
          <li key={i} className={`grid gap-2 py-2 border-b last:border-0 text-[13.5px] ${t.line}`} style={{ gridTemplateColumns: '92px 14px minmax(0,1fr)' }}>
            <time className={`text-[12.5px] tabular-nums ${t.faint}`}>{ago(f.at)}</time>
            {f.tone === 'neutral' ? <span /> : <Mark kind={f.tone === 'bad' ? 'bad' : f.tone === 'warn' ? 'warn' : 'ok'} className="mt-1.5" />}
            <span className={t.muted}><b className={t.text}>{projectName(report.projects, f.project)}.</b> {f.text}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** This month's money, from the same books as the classic dashboard. */
function MoneyStrip() {
  const t = useTone();
  const m = monthKey(0);
  const month = useMoney(m);
  const books = useMoney();
  const failed = month.error || books.error;
  const d = month.data, b = books.data;
  const cell = (label: string, value: string, tone?: 'up' | 'down', sub?: string) => (
    <div className={`py-1 pr-4 lg:border-r last:border-0 ${t.line}`}>
      <div className={`text-[12.5px] ${t.muted}`}>{label}</div>
      <div className={`text-[22px] font-semibold tabular-nums leading-tight mt-0.5 ${tone === 'down' ? t.down : tone === 'up' ? t.up : t.text}`}>{value}</div>
      {sub && <div className={`text-[12px] mt-0.5 ${t.faint}`}>{sub}</div>}
    </div>
  );
  return (
    <Panel title="Money" sub={`${monthLabel(m, true)} so far, from your books`} right={<Btn small href="/app/hq/money">Open Money</Btn>}>
      {failed ? (
        <p className={`text-[13.5px] ${t.down}`}>Could not load the books. Open Money for the details.</p>
      ) : !d || !b ? (
        <p className={`text-[13.5px] ${t.muted}`}>Loading the books…</p>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-3">
          {cell('Cash today', usd(b.totalCashBalance), undefined, `${b.activeCompanies} companies`)}
          {cell('Revenue', usd(d.totalRevenue))}
          {cell('Expenses', usd(d.totalExpenses))}
          {cell('Net', usd(d.netProfit), d.netProfit < 0 ? 'down' : d.netProfit > 0 ? 'up' : undefined)}
        </div>
      )}
    </Panel>
  );
}

export function TodayView() {
  const t = useTone();
  const { report, error, rankedOpen } = useHq();
  if (!report) return <p className={`p-6 ${error ? t.down : t.muted}`}>{error || 'Loading HQ…'}</p>;
  const ranked = report.items.filter((i) => i.rank).sort((a, b) => a.rank! - b.rank!);
  const exceptions = report.items.filter((i) => i.tone !== 'good').length;
  const net = report.totals.revenue30d;
  const top = report.projects.filter((p) => (p.active || 0) > 0).sort((a, b) => (b.active || 0) - (a.active || 0)).slice(0, 2);
  const total30 = report.projects.reduce((acc, p) => (p.series ? acc.map((v, i) => v + (p.series![i] || 0)) : acc), new Array(30).fill(0) as number[]);
  // Fill the empty slots of the ranked row, then the space beside the work chart.
  const extra = portfolioTiles(report);
  const slots = ranked.length % 3 ? 3 - (ranked.length % 3) : 0;
  const want = slots === 1 ? 6 : 4;
  const slotTiles = slots && extra.length >= 2 ? extra.splice(0, Math.min(want, extra.length - (extra.length % 2))) : [];
  const hasWork = report.projects.some((p) => (p.commits14d || 0) > 0 || (p.active || 0) > 0);
  const restTiles = hasWork ? extra.slice(0, extra.length - (extra.length % 2)) : [];
  return (
    <div className="max-w-[1260px]">
      <RunStrip />
      <SampleBanner show={!!report.sample} />
      <section className="pt-4 pb-6">
        <p className={`text-[14px] ${t.muted}`}>{nyDay(report.runAt)}</p>
        <h1 className={`font-serif italic font-normal text-[40px] sm:text-[54px] leading-[1.03] tracking-tight mt-2 ${t.text}`}>
          <span className="block">{HEAD[Math.min(3, rankedOpen)]} you today.</span>
          <span className={`block ${t.faint}`}>{rankedOpen ? 'Everything else can wait.' : 'Go build.'}</span>
        </h1>
        <p className={`text-[14px] mt-3 ${t.muted}`}>
          Written at {nyTime(report.runAt)} across {report.projects.length} projects. {exceptions} exception{exceptions === 1 ? '' : 's'}, {ranked.length} ranked for today.{' '}
          <Link href="/app/hq/briefing" className={`font-semibold underline underline-offset-4 ${t.text}`}>Read the full briefing</Link>
        </p>
      </section>

      {ranked.length > 0 && (
        <ol className="grid gap-4 lg:grid-cols-3">
          {ranked.map((it) => <ItemCard key={it.id} it={it} report={report} />)}
          {slotTiles.length > 0 && <li className={`list-none flex ${SLOT_SPAN[slots]}`}><TileCard className="flex-1" title="Across the portfolio" sub="Numbers the strip below doesn't show." tiles={slotTiles} cols={slots * 2} /></li>}
        </ol>
      )}

      <section className={`grid grid-cols-2 lg:grid-cols-5 border rounded-2xl mt-5 ${t.card}`} aria-label="Portfolio numbers">
        <Kpi label="New users, 7 days" value={fmt(report.totals.new7)} sub={<><Delta v={report.totals.prev7 ? ((report.totals.new7 - report.totals.prev7) / report.totals.prev7) * 100 : null} /> on the week before</>}>
          <div className="mt-2"><Sparkline values={total30} w={150} h={28} /></div>
        </Kpi>
        <Kpi label="Active yesterday" value={fmt(report.totals.active)} sub={top.map((p) => `${fmt(p.active)} on ${p.name}`).join(', ')} />
        <Kpi label="Revenue, 30 days" value={usd(net)} sub={report.projects.filter((p) => (p.revenue30d || 0) > 0).map((p) => p.name).join(' and ') || 'Nothing collected'} />
        <Kpi label="Sites answering" value={`${report.totals.sitesUp} of ${report.totals.sitesChecked}`} sub={report.totals.sitesUp < report.totals.sitesChecked ? 'See the broken items' : 'All up'} />
        <Kpi label="Projects with data" value={`${report.coverage.withData} of ${report.coverage.projects}`} sub={report.coverage.missing.length ? <Link className="underline underline-offset-4" href="/app/hq/engine">{report.coverage.missing.length} need a login</Link> : 'All connected'} />
      </section>

      <div className="mt-5">
        <MoneyStrip />
      </div>

      <div className="mt-5">
        <Panel title={`All ${report.projects.length}`} sub="Sorted by what needs you. Pick a project to open it." right={<div className={`flex gap-3 flex-wrap text-[12.5px] ${t.muted}`}>{(['needs', 'watch', 'healthy', 'quiet', 'building'] as const).map((k) => <span key={k} className="inline-flex items-center gap-1.5"><Mark kind={k} />{STATUS[k]}</span>)}</div>}>
          <ProjectsTable report={report} />
        </Panel>
      </div>

      {(hasWork || report.feed.length > 0 || restTiles.length > 0) && (
        <div className={`grid gap-5 mt-5 ${hasWork && (report.feed.length || restTiles.length) ? 'lg:grid-cols-2' : ''}`}>
          {hasWork && <WorkVsUsers report={report} />}
          {(report.feed.length > 0 || restTiles.length > 0) && (
            <div className="flex flex-col gap-5">
              <Feed report={report} />
              {restTiles.length > 0 && <TileCard className="flex-1" title="Across the portfolio" sub="Numbers the strip above doesn't show." tiles={restTiles} />}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export type { HqProject };
