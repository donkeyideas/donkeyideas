'use client';

import Link from 'next/link';
import { useHq } from './use-hq';
import { RunStrip } from './today-view';
import { useTone, Mark, Panel, SampleBanner, Btn, nyTime } from './ui';
import { SLOT_SPAN, lastSpan } from './fill';
import { useConnections } from './use-connections';

const STEP_COLS: Record<number, string> = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' };

function LiveConnections() {
  const t = useTone();
  const { data, checking, error, recheck } = useConnections();
  const ok = data ? data.checks.filter((c) => c.state === 'ok').length : 0;
  return (
    <Panel
      title="Databases, checked just now"
      sub={data ? `${ok} of ${data.checks.length} answer right now. Checked at ${nyTime(data.checkedAt)}, read-only. This does not need a run.` : checking ? 'Checking each database…' : 'Not checked yet.'}
      right={<Btn small onClick={recheck} disabled={checking}>{checking ? 'Checking…' : 'Check again'}</Btn>}
    >
      {error && <p className={`text-[13.5px] ${t.down}`}>The check failed: {error}</p>}
      {data && (
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px]">
            <thead><tr className={`text-left ${t.muted}`}>{['Project', 'Status', 'Setting used', 'What happened'].map((h) => <th key={h} className={`font-medium py-2 px-2 border-b ${t.line}`}>{h}</th>)}</tr></thead>
            <tbody>
              {data.checks.map((c) => (
                <tr key={c.project}>
                  <td className={`py-2 px-2 border-b font-semibold ${t.line} ${t.text}`}>{c.name}</td>
                  <td className={`py-2 px-2 border-b whitespace-nowrap ${t.line}`}>
                    <span className="inline-flex items-center gap-1.5"><Mark kind={c.state === 'ok' ? 'ok' : c.state === 'error' ? 'bad' : 'unknown'} />{c.state === 'ok' ? 'Connected' : c.state === 'error' ? 'Error' : 'Not set up'}</span>
                  </td>
                  <td className={`py-2 px-2 border-b ${t.line}`}>{c.setting ? <code className="text-[12px]">{c.setting}</code> : <span className={t.muted}>Add <code className="text-[12px]">{c.needs}</code></span>}</td>
                  <td className={`py-2 px-2 border-b ${t.line} ${c.state === 'error' ? t.down : t.muted}`}>{c.detail}{c.ms != null && c.state === 'ok' ? `, ${c.ms} ms` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

const SCHEDULE: [string, string][] = [
  ['Every day, 6:00 AM', 'Morning briefing for every project, emailed. On Sundays it is the weekly deep dive on the stronger model.'],
  ['Every day, 6:00 PM', 'Evening refresh, no email. The model is only called if the list of problems changed since the morning.'],
  ['Any time', 'Run the agent now, and Ask. Both count against the same budget.'],
];

export function EngineView() {
  const t = useTone();
  const { report, credit, error } = useHq();
  if (!report) return <p className={`p-6 ${error ? t.down : t.muted}`}>{error || 'Loading HQ…'}</p>;
  const spent = credit?.spent ?? 0;
  const budget = credit?.budget ?? 120;
  const daysIn = credit ? Math.max(1, Math.round((Date.now() - new Date(credit.cycleStart).getTime()) / 86_400_000)) : 1;
  const projected = (spent / daysIn) * 30;
  const nSteps = report.run.steps.length;
  const stepCols = nSteps <= 5 ? Math.max(1, nSteps) : nSteps % 3 === 0 ? 3 : nSteps % 4 === 0 ? 4 : 5;
  return (
    <div className="max-w-[1260px]">
      <RunStrip />
      <SampleBanner show={!!report.sample} />
      <div className="pt-4 pb-6">
        <h1 className={`font-serif italic text-[44px] leading-tight ${t.text}`}>Engine room</h1>
        <p className={`mt-1 ${t.muted}`}>How the agent runs, what it can see, and what it costs.</p>
      </div>

      <div className="mb-5">
        <LiveConnections />
      </div>

      <Panel title="Last run, step by step" sub={`${report.kind} run at ${nyTime(report.runAt)}, ${(report.run.durationMs / 1000).toFixed(0)} seconds.`}>
        <ol className={`grid gap-0 sm:grid-cols-2 ${STEP_COLS[stepCols]}`}>
          {report.run.steps.map((s, i) => (
            <li key={i} className={`pr-3 py-3 border-t-2 mr-3 ${t.line} ${i === report.run.steps.length - 1 ? SLOT_SPAN[lastSpan(report.run.steps.length, stepCols)] : ''}`}>
              <div className={`text-[12.5px] ${t.faint}`}>Step {i + 1}, {(s.ms / 1000).toFixed(1)} s</div>
              <h3 className={`text-[15px] font-semibold mt-0.5 ${t.text}`}>{s.name}</h3>
              <p className={`text-[12.5px] mt-1 ${t.muted}`}>{s.detail}</p>
            </li>
          ))}
        </ol>
        <p className={`text-[13px] mt-2 ${t.muted}`}>Model: {report.run.model || 'not used'} ({report.run.ai.replace(/-/g, ' ')}). Tokens {report.run.tokensIn.toLocaleString()} in, {report.run.tokensOut.toLocaleString()} out. Cost ${report.run.cost.toFixed(3)}.</p>
        {report.run.notes.map((n, i) => <p key={i} className={`text-[13px] mt-1 ${t.muted}`}>{n}</p>)}
      </Panel>

      <div className="grid gap-5 mt-5 lg:grid-cols-2">
        <Panel className="h-full" title="API credit this cycle" sub={credit ? `Cycle started ${new Date(credit.cycleStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}. HQ stops calling the model at the budget.` : undefined}>
          <div className={`text-[28px] font-semibold ${t.text}`}>${spent.toFixed(2)} <span className={`text-[15px] font-medium ${t.muted}`}>of ${budget}</span></div>
          <div className={`relative h-3 rounded-full mt-3 ${t.well}`} role="img" aria-label={`$${spent.toFixed(2)} of $${budget} used, about $${projected.toFixed(0)} by the end of the cycle`}>
            <div className="h-3 rounded-full" style={{ width: `${Math.min(100, (spent / budget) * 100)}%`, background: t.blue }} />
            <div className="absolute -top-1 h-5 w-[1.5px] bg-current" style={{ left: `${Math.min(100, (projected / budget) * 100)}%` }} />
          </div>
          <p className={`text-[12.5px] mt-2 ${t.muted}`}>At this pace about ${projected.toFixed(0)} by the end of the cycle. The line marks it.</p>
          <p className={`text-[12.5px] mt-3 rounded-lg px-3 py-2 ${t.well} ${t.muted}`}>Also set a spend limit on the HQ workspace in the Claude Console, and keep auto-reload off. Every call is listed on <Link className="underline" href="/app/api-usage">API Usage &amp; Costs</Link>.</p>
        </Panel>
        <Panel className="h-full" title="Schedule" sub="Runs on Vercel, so it works with your PC off.">
          <ul>{SCHEDULE.map(([w, d]) => <li key={w} className={`grid grid-cols-[140px_minmax(0,1fr)] gap-3 py-2 border-b last:border-0 text-[13.5px] ${t.line}`}><span className={t.muted}>{w}</span><span className={t.text}>{d}</span></li>)}</ul>
        </Panel>
      </div>

      <div className="mt-5">
        <Panel title="What the last run could see" sub={`${report.coverage.withData} of ${report.coverage.projects} projects have a working database login.`}>
          <div className="overflow-x-auto">
            <table className="w-full text-[13.5px]">
              <thead><tr className={`text-left ${t.muted}`}>{['Project', 'Database', 'Site', 'Domain', 'Deploys', 'Git'].map((h) => <th key={h} className={`font-medium py-2 px-2 border-b ${t.line}`}>{h}</th>)}</tr></thead>
              <tbody>
                {report.projects.map((p) => {
                  const h = (k: string) => p.health.find((x) => x.key === k);
                  const cell = (k: string) => { const x = h(k); return x ? <span className="inline-flex items-center gap-1.5" title={x.detail}><Mark kind={x.state} />{x.state === 'ok' ? 'OK' : x.state === 'unknown' ? 'Unknown' : x.detail.slice(0, 32)}</span> : <span className={t.faint}>–</span>; };
                  const env = report.coverage.missing.find((m) => m.project === p.name)?.env;
                  return (
                    <tr key={p.key}>
                      <td className={`py-2 px-2 border-b font-semibold ${t.line} ${t.text}`}>{p.name}</td>
                      <td className={`py-2 px-2 border-b ${t.line}`}>{p.data === 'live' ? <span className="inline-flex items-center gap-1.5"><Mark kind="ok" />Connected</span> : p.data === 'error' ? <span className="inline-flex items-center gap-1.5"><Mark kind="bad" />Error</span> : <span className={t.muted}>Set <code className="text-[12px]">{env}</code></span>}</td>
                      <td className={`py-2 px-2 border-b ${t.line}`}>{cell('site')}</td>
                      <td className={`py-2 px-2 border-b ${t.line}`}>{cell('domain')}</td>
                      <td className={`py-2 px-2 border-b ${t.line}`}>{cell('deploy')}</td>
                      <td className={`py-2 px-2 border-b ${t.line} ${t.muted}`}>{p.repo || 'Not in git'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
