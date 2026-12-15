'use client';

import Link from 'next/link';
import { useHq } from './use-hq';
import { ItemCard, RunStrip } from './today-view';
import { useTone, Mark, SampleBanner, Delta, fmt, usd, nyDay, nyTime } from './ui';
import { TileCard, portfolioTiles, type Tile } from './fill';

export function BriefingView() {
  const t = useTone();
  const { report, error, credit } = useHq();
  if (!report) return <p className={`p-6 ${error ? t.down : t.muted}`}>{error || 'Loading HQ…'}</p>;
  const tot = report.totals;
  const railTiles: Tile[] = [
    { label: 'New users, 7 days', value: fmt(tot.new7), sub: tot.prev7 ? <><Delta v={((tot.new7 - tot.prev7) / tot.prev7) * 100} /> on last week</> : undefined },
    { label: 'Active yesterday', value: fmt(tot.active) },
    { label: 'Revenue, 30 days', value: usd(tot.revenue30d) },
    { label: 'Sites answering', value: `${tot.sitesUp} of ${tot.sitesChecked}`, tone: tot.sitesUp < tot.sitesChecked ? 'down' : undefined },
    ...portfolioTiles(report).filter((k) => /New users, 30|Paying/.test(k.label)).map((k) => ({ ...k, sub: undefined })),
  ];
  const sec = (tone: 'broken' | 'warning' | 'good', title: string, sub: string) => {
    const list = report.items.filter((i) => i.tone === tone);
    if (!list.length) return null;
    return (
      <section id={tone} className="mb-8 scroll-mt-20">
        <div className="flex items-baseline gap-3 mb-3">
          <h2 className={`font-serif italic text-[28px] leading-tight ${t.text}`}>{title}</h2>
          <span className={`text-[13.5px] ${t.muted}`}>{list.length} {sub}</span>
        </div>
        <ol className="grid gap-3">{list.map((it) => <ItemCard key={it.id} it={it} report={report} compact />)}</ol>
      </section>
    );
  };
  return (
    <div className="max-w-[1260px]">
      <RunStrip />
      <SampleBanner show={!!report.sample} />
      <div className="pt-4 pb-6">
        <h1 className={`font-serif italic text-[44px] leading-tight ${t.text}`}>{report.kind === 'weekly' ? 'Sunday briefing' : 'Morning briefing'}</h1>
        <p className={`mt-1 ${t.muted}`}>{nyDay(report.runAt)}. {report.headline.line1} {report.headline.line2}</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] items-start">
        <div>
          {report.weekly && (
            <section className={`border rounded-2xl p-5 mb-8 ${t.card}`}>
              <h2 className={`font-serif italic text-[26px] ${t.text}`}>{report.weekly.title}</h2>
              <p className={`text-[14.5px] mt-2 leading-relaxed ${t.muted}`}>{report.weekly.body}</p>
            </section>
          )}
          {sec('broken', 'Broken', 'things are not working right now.')}
          {sec('warning', 'Warnings', 'things still work but are moving the wrong way.')}
          {sec('good', 'Good', 'things worth knowing. No action needed.')}
          {report.recommendations.length > 0 && (
            <section className="mb-8">
              <h2 className={`font-serif italic text-[28px] mb-3 ${t.text}`}>What I would do</h2>
              <div className={`border rounded-2xl ${t.card}`}>
                {report.recommendations.map((r, i) => (
                  <div key={i} className={`px-5 py-4 border-b last:border-0 ${t.line}`}>
                    <h3 className={`text-[16px] font-semibold ${t.text}`}>{r.title}</h3>
                    <p className={`text-[14px] mt-1.5 ${t.muted}`}>{r.body}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="mb-8">
            <h2 className={`font-serif italic text-[28px] mb-3 ${t.text}`}>Project by project</h2>
            <ul className={`border rounded-2xl ${t.card}`}>
              {report.projects.map((p) => (
                <li key={p.key} className={`grid sm:grid-cols-[200px_minmax(0,1fr)] gap-1 sm:gap-3 px-5 py-2.5 border-b last:border-0 text-[14px] ${t.line}`}>
                  <span className="inline-flex items-center gap-2"><Mark kind={p.status} /><Link href={`/app/hq/p/${p.key}`} className={`font-semibold underline underline-offset-4 decoration-current/25 ${t.text}`}>{p.name}</Link></span>
                  <span className={t.muted}>{p.take || p.line}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="grid gap-4 lg:sticky lg:top-20">
          <nav aria-label="In this briefing" className={`border rounded-2xl p-4 ${t.card}`}>
            <h2 className={`text-[14.5px] font-semibold mb-2 ${t.text}`}>In this briefing</h2>
            <ul className="text-[13.5px]">
              {([['broken', 'Broken'], ['warning', 'Warnings'], ['good', 'Good']] as const).map(([k, name]) => {
                const n = report.items.filter((i) => i.tone === k).length;
                return (
                  <li key={k} className={`flex items-center justify-between py-1.5 border-b last:border-0 ${t.line}`}>
                    <span className="inline-flex items-center gap-2"><Mark kind={k} />{n ? <a href={`#${k}`} className={`underline underline-offset-4 decoration-current/30 ${t.text}`}>{name}</a> : <span className={t.muted}>{name}</span>}</span>
                    <span className={`font-semibold tabular-nums ${k === 'broken' && n ? t.down : k === 'warning' && n ? t.warn : k === 'good' && n ? t.up : t.muted}`}>{n}</span>
                  </li>
                );
              })}
            </ul>
          </nav>
          <TileCard title="The portfolio this week" tiles={railTiles} />
          <div className={`border rounded-2xl p-4 ${t.card}`}>
            <h2 className={`text-[14.5px] font-semibold mb-2 ${t.text}`}>How this was written</h2>
            <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-[13.5px]">
              <dt className={t.muted}>Written</dt><dd className={`text-right font-semibold ${t.text}`}>{nyTime(report.runAt)}</dd>
              <dt className={t.muted}>Projects with data</dt><dd className={`text-right font-semibold ${t.text}`}>{report.coverage.withData} of {report.coverage.projects}</dd>
              <dt className={t.muted}>Model</dt><dd className={`text-right font-semibold ${t.text}`}>{report.run.model || 'None'}</dd>
              <dt className={t.muted}>Cost of this run</dt><dd className={`text-right font-semibold tabular-nums ${t.text}`}>${report.run.cost.toFixed(3)}</dd>
              {credit && <><dt className={t.muted}>Spent this cycle</dt><dd className={`text-right font-semibold tabular-nums ${t.text}`}>${credit.spent.toFixed(2)} of ${credit.budget}</dd></>}
            </dl>
            <p className={`text-[12.5px] mt-3 rounded-lg px-3 py-2 ${t.well} ${t.muted}`}>Every number was computed by a query before the model saw it. The model writes the words and picks the order. It cannot add alerts.</p>
            {report.run.notes.map((n, i) => <p key={i} className={`text-[12.5px] mt-2 ${t.muted}`}>{n}</p>)}
          </div>
        </aside>
      </div>
    </div>
  );
}
