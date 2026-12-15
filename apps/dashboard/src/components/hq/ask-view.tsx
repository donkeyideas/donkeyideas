'use client';

import { useState } from 'react';
import { useHq } from './use-hq';
import { useTone, Btn, SampleBanner } from './ui';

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
    <div className="max-w-[900px]">
      <SampleBanner show={!!report?.sample} />
      <div className="pt-2 pb-5">
        <h1 className={`font-serif italic text-[44px] leading-tight ${t.text}`}>Ask the agent</h1>
        <p className={`mt-1 ${t.muted}`}>Plain questions about any project. It answers from today&apos;s report and read-only queries, and shows the queries it ran.</p>
      </div>
      <section className={`border rounded-2xl p-5 ${t.card}`}>
        <form className="flex gap-2.5" onSubmit={(e) => { e.preventDefault(); go(q); }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about a project, a number, or what changed" aria-label="Your question"
            className={`flex-1 min-w-0 rounded-xl border px-3.5 py-2.5 text-[15px] bg-transparent ${t.line} ${t.text}`} />
          <button type="submit" disabled={busy} className={`rounded-xl border px-4 font-semibold text-[14px] ${t.btnPrimary} disabled:opacity-60`}>{busy ? 'Working' : 'Ask'}</button>
        </form>
        <div className="flex gap-2 flex-wrap mt-3">{SUGGEST.map((s) => <Btn key={s} small onClick={() => { setQ(s); go(s); }}>{s}</Btn>)}</div>
        {credit && !credit.keySet && <p className={`text-[13px] mt-3 ${t.muted}`}>Ask needs ANTHROPIC_API_KEY in Vercel.</p>}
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
    </div>
  );
}
