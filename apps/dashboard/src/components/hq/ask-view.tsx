'use client';

import { useState } from 'react';
import { useHq } from './use-hq';
import { useTone, SampleBanner, Mark, StatusLabel, fmt, usd, projectName, nyTime } from './ui';
import { SLOT_SPAN, lastSpan } from './fill';

interface Answer { answer: string; queries: { project: string; sql: string; rows: number; error?: string }[]; cost: number; model: string }

const SUGGEST = [
  'Why are Go Virall signups not paying?',
  'Which projects cost money and bring none in?',
  'What changed on ArguFight this week?',
  'How many Bet Tape users logged a ticket in the last 7 days?',
];

export function AskView() {
  const t = useTone();
  const { report, credit } = useHq();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState<string | null>(null);
  const [a, setA] = useState<Answer | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const flagged = (report?.items || []).slice().sort((x, y) => (x.rank || 99) - (y.rank || 99) || y.severity - x.severity).slice(0, 5);
  const projects = report?.projects || [];
  const ask = (question: string) => { setQ(question); go(question); if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const go = async (question: string) => {
    if (!question.trim() || busy) return;
    setBusy(true); setErr(null); setA(null); setAsked(question);
    try {
      const res = await fetch('/api/hq/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error?.message || 'The agent could not answer.');
      setA(j);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-[1260px]">
      <SampleBanner show={!!report?.sample} />
      <div className="pt-2 pb-5">
        <h1 className={`font-serif italic text-[44px] leading-tight ${t.text}`}>Ask the agent</h1>
        <p className={`mt-1 ${t.muted}`}>Plain questions about any project. It answers from today&apos;s report and read-only queries, and shows the queries it ran.</p>
      </div>
      <div className={`grid gap-5 ${flagged.length ? 'lg:grid-cols-[minmax(0,1fr)_380px]' : ''}`}>
      <section className={`border rounded-2xl p-5 flex flex-col ${t.card}`}>
        <form className="flex gap-2.5" onSubmit={(e) => { e.preventDefault(); go(q); }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about a project, a number, or what changed" aria-label="Your question"
            className={`flex-1 min-w-0 rounded-xl border px-3.5 py-2.5 text-[15px] bg-transparent ${t.line} ${t.text}`} />
          <button type="submit" disabled={busy} className={`rounded-xl border px-4 font-semibold text-[14px] ${t.btnPrimary} disabled:opacity-60`}>{busy ? 'Working' : 'Ask'}</button>
        </form>
        <ul className="mt-4 -mx-5" aria-label="Questions to try">
          {SUGGEST.map((s) => (
            <li key={s}>
              <button type="button" disabled={busy} onClick={() => { setQ(s); go(s); }} className={`w-full text-left px-5 py-2.5 border-t text-[14px] ${t.line} ${t.hover} ${t.text} disabled:opacity-60`}>{s}</button>
            </li>
          ))}
        </ul>
        {credit && !credit.keySet && <p className={`text-[13px] mt-3 ${t.muted}`}>Ask needs ANTHROPIC_API_KEY in Vercel.</p>}
        {!asked && report && (
          <div className="mt-auto pt-5">
          <dl className={`grid grid-cols-2 sm:grid-cols-4 gap-px -mx-5 -mb-5 border-t bg-[var(--hq-line)] ${t.line} rounded-b-2xl overflow-hidden`}>
            {[
              ['Report written', nyTime(report.runAt)],
              ['Can query', `${report.coverage.withData} of ${report.coverage.projects} databases`],
              ['Budget left', credit ? `$${Math.max(0, credit.budget - credit.spent).toFixed(2)}` : '–'],
              ['Model', report.run.model || 'Not set'],
            ].map(([k, v]) => (
              <div key={k} className="bg-[var(--hq-card)] px-5 py-3.5">
                <dt className={`text-[12.5px] ${t.muted}`}>{k}</dt>
                <dd className={`text-[15px] font-semibold mt-0.5 truncate ${t.text}`}>{v}</dd>
              </div>
            ))}
          </dl>
          </div>
        )}
        {asked && (
          <div className="mt-6">
            <p className={`font-serif italic text-[24px] leading-snug ${t.text}`}>{asked}</p>
            {busy && <p className={`mt-3 text-[14px] ${t.muted}`}>Running read-only queries…</p>}
            {err && <p className={`mt-3 text-[14px] ${t.down}`}>{err}</p>}
            {a && (
              <>
                <div className={`mt-3 text-[15px] leading-relaxed whitespace-pre-wrap max-w-[70ch] ${t.text}`}>{a.answer}</div>
                {a.queries.length > 0 && (
                  <details className={`mt-4 text-[12.5px] ${t.muted}`}>
                    <summary className="cursor-pointer">{a.queries.length} quer{a.queries.length === 1 ? 'y' : 'ies'} run</summary>
                    {a.queries.map((x, i) => (
                      <div key={i} className="mt-2">
                        <div>{x.project}: {x.error ? <span className={t.down}>{x.error}</span> : `${x.rows} rows`}</div>
                        <pre className={`mt-1 p-3 rounded-lg overflow-auto text-[12px] ${t.well}`}>{x.sql}</pre>
                      </div>
                    ))}
                  </details>
                )}
                <p className={`text-[12.5px] mt-3 ${t.faint}`}>{a.model ? `${a.model}, cost $${a.cost.toFixed(3)}.` : ''}</p>
              </>
            )}
          </div>
        )}
      </section>
      {flagged.length > 0 && (
        <section className={`border rounded-2xl ${t.card}`} aria-label="Ask about what was flagged">
          <div className="px-5 pt-4">
            <h2 className={`text-[15px] font-semibold ${t.text}`}>Ask about what was flagged</h2>
            <p className={`text-[13px] mt-0.5 ${t.muted}`}>One click asks what is behind it and what to do first.</p>
          </div>
          <ul className="mt-2 pb-2">
            {flagged.map((it) => (
              <li key={it.id}>
                <button type="button" disabled={busy} onClick={() => ask(`What is behind "${it.title}" on ${projectName(report!.projects, it.project)}, and what should I do first?`)}
                  className={`w-full text-left grid gap-2 px-5 py-2.5 border-t ${t.line} ${t.hover} disabled:opacity-60`} style={{ gridTemplateColumns: '14px minmax(0,1fr)' }}>
                  <Mark kind={it.tone} className="mt-1.5" />
                  <span>
                    <span className={`block text-[12.5px] ${t.muted}`}>{it.project === 'portfolio' ? 'The portfolio' : projectName(report!.projects, it.project)}</span>
                    <span className={`block text-[14px] ${t.text}`}>{it.title}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>

      {projects.length > 0 && (
        <section className="mt-6">
          <h2 className={`text-[15px] font-semibold ${t.text}`}>Or ask about one project</h2>
          <p className={`text-[13px] mt-0.5 mb-3 ${t.muted}`}>Each one asks what changed this week and what to look at first.</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {projects.map((p, i) => (
              <li key={p.key} className={i === projects.length - 1 ? SLOT_SPAN[lastSpan(projects.length, 4)] : ''}>
                <button type="button" disabled={busy} onClick={() => ask(`What changed on ${p.name} this week, and what should I look at first?`)}
                  className={`w-full h-full text-left border rounded-2xl px-4 py-3.5 ${t.card} ${t.hover} disabled:opacity-60`}>
                  <span className={`flex items-center justify-between gap-2 text-[14.5px] font-semibold ${t.text}`}>{p.name}</span>
                  <span className={`block text-[12.5px] mt-0.5 ${t.muted}`}><StatusLabel status={p.status} /></span>
                  <span className="grid grid-cols-3 gap-2 mt-3">
                    {[[`${p.unit}, 7d`, fmt(p.new7)], ['Active', fmt(p.active)], ['Revenue, 30d', p.revenue30d == null ? '–' : usd(p.revenue30d)]].map(([l, v]) => (
                      <span key={l} className="min-w-0">
                        <span className={`block text-[11.5px] truncate ${t.faint}`}>{l}</span>
                        <span className={`block text-[16px] font-semibold tabular-nums ${t.text}`}>{v}</span>
                      </span>
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
