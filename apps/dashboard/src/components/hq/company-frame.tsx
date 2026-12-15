'use client';

// One page per company. The header (name switcher, money strip, tab row) sits
// above every company page; each tab is the old page, unchanged, with its own
// title hidden because the tab already names it (see .hq-co-tab in hq-skin.css).
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { useCompanies } from '@/lib/hooks/use-companies';
import { useHq } from './use-hq';
import { useMoney, monthKey, monthLabel } from './use-money';
import { useTone, StatusLabel, Btn, usd, fmt } from './ui';
import { TileGrid } from './fill';
import { COMPANY_TABS, companyTabFor, companyFor } from './nav';
import type { HqProject } from '@/lib/hq/types';

/** Each company's HQ project, when one matches by name. */
export function useCompanyProjects(companies: any[]) {
  const { report } = useHq();
  return useMemo(() => {
    const map = new Map<string, HqProject>();
    for (const p of report?.projects || []) {
      const c = companyFor(companies, p.companyMatch, p.name);
      if (c && !map.has(c.id)) map.set(c.id, p);
    }
    return map;
  }, [report, companies]);
}

export function useCompanyList() {
  const { companies: stored, currentCompany, setCurrentCompany } = useAppStore();
  const { data } = useCompanies();
  const companies: any[] = Array.isArray(data) ? data : Array.isArray(stored) ? stored : [];
  const current = (currentCompany && companies.find((c) => c.id === currentCompany.id)) || currentCompany || companies[0] || null;
  return { companies, current, setCurrentCompany, loaded: Array.isArray(data) };
}

const signedClass = (t: ReturnType<typeof useTone>, v: number | null | undefined) => (v == null || v === 0 ? t.muted : v < 0 ? t.down : t.up);
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${usd(Math.abs(v))}`;

function Picker({ companies, current, onPick, onClose }: { companies: any[]; current: any; onPick: (c: any) => void; onClose: () => void }) {
  const t = useTone();
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const month = monthKey(0);
  const { data } = useMoney(month);
  const projects = useCompanyProjects(companies);
  useEffect(() => {
    input.current?.focus();
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [onClose]);
  const list = companies.filter((c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()));
  const groups: [string, any[]][] = [
    ['Live', list.filter((c) => projects.get(c.id)?.group === 'live')],
    ['In the workshop', list.filter((c) => projects.get(c.id)?.group === 'workshop')],
    ['Everything else', list.filter((c) => !['live', 'workshop'].includes(projects.get(c.id)?.group || ''))],
  ];
  const shown = groups.filter(([, cs]) => cs.length);
  return (
    <div ref={box} className={`absolute left-0 top-full mt-2 z-40 w-[380px] max-w-[calc(100vw-32px)] border rounded-2xl p-2 shadow-[var(--hq-shadow)] bg-[var(--hq-card)] border-[var(--hq-line-strong)] hq-pop-in`}>
      <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a company" aria-label="Find a company"
        className={`w-full rounded-[9px] border px-2.5 py-2 text-[13.5px] outline-none bg-[var(--hq-well)] ${t.line} ${t.text} focus:border-[var(--hq-line-strong)]`}
        onKeyDown={(e) => { if (e.key === 'Enter' && list[0]) onPick(list[0]); }} />
      <div className="max-h-[380px] overflow-y-auto mt-1.5" role="listbox" aria-label="Companies">
        {shown.length === 0 && <p className={`px-2.5 py-3 text-[13px] ${t.muted}`}>No company by that name.</p>}
        {shown.map(([name, cs], gi) => (
          <div key={name}>
            <div className={`flex justify-between px-2.5 pt-2.5 pb-1 text-[12px] ${t.faint}`}><span>{name}</span>{gi === 0 && <span>Net in {monthLabel(month, true)}</span>}</div>
            {cs.map((c) => {
              const row = data?.companies.find((x) => x.id === c.id);
              const p = projects.get(c.id);
              return (
                <button key={c.id} type="button" role="option" aria-selected={c.id === current?.id} onClick={() => onPick(c)}
                  className={`w-full grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 text-left px-2.5 py-2 rounded-[9px] ${c.id === current?.id ? 'bg-[var(--hq-well)]' : ''} ${t.hover}`}>
                  <span className="min-w-0">
                    <span className={`block text-[14px] font-semibold truncate ${t.text}`}>{c.name}</span>
                    <span className={`block text-[12.5px] ${t.muted}`}>{p ? <StatusLabel status={p.status} /> : (c.status || 'active')}</span>
                  </span>
                  <span className={`text-[13px] tabular-nums ${signedClass(t, row?.profit)}`}>{row ? signed(row.profit) : '–'}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CompanyFrame({ children }: { children: React.ReactNode }) {
  const t = useTone();
  const pathname = usePathname() || '';
  const tab = companyTabFor(pathname);
  const { companies, current, setCurrentCompany, loaded } = useCompanyList();
  const projects = useCompanyProjects(companies);
  const [picking, setPicking] = useState(false);
  const all = useMoney();
  const month = monthKey(0);
  const thisMonth = useMoney(month);

  // The old pages read the Active Company; make sure there is one.
  useEffect(() => {
    if (current && !useAppStore.getState().currentCompany) setCurrentCompany(current);
  }, [current, setCurrentCompany]);

  if (loaded && !companies.length) {
    return (
      <div className={`border rounded-2xl p-6 max-w-[640px] ${t.card}`}>
        <p className={`font-serif italic text-[30px] leading-tight ${t.text}`}>No companies in your books yet</p>
        <p className={`text-[14px] mt-2 ${t.muted}`}>Add one from Money with New company, and every company tab opens on it.</p>
        <div className="mt-4"><Btn href="/app/hq/money" primary>Open Money</Btn></div>
      </div>
    );
  }

  const p = current ? projects.get(current.id) : undefined;
  const row = current ? all.data?.companies.find((c) => c.id === current.id) : undefined;
  const mrow = current ? thisMonth.data?.companies.find((c) => c.id === current.id) : undefined;
  const m = monthLabel(month, true);
  const what = p?.what || current?.tagline || current?.description || '';
  const pick = (c: any) => { setCurrentCompany(c); setPicking(false); };

  return (
    <div>
      <div className="flex justify-between items-end gap-5 flex-wrap pb-5">
        <div className="min-w-0">
          <div className="relative inline-block">
            <h1 className="m-0">
              <button type="button" onClick={() => setPicking(!picking)} aria-haspopup="listbox" aria-expanded={picking}
                className={`inline-flex items-center gap-2.5 text-left font-serif italic leading-none tracking-[-0.01em] ${t.text}`}
                style={{ fontSize: 'clamp(38px, 4vw, 50px)' }}>
                <span>{current?.name || 'Companies'}</span>
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden className={`mt-2 opacity-60 transition-transform ${picking ? 'rotate-180' : ''}`}><path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <span className="sr-only">Switch company</span>
              </button>
            </h1>
            {picking && <Picker companies={companies} current={current} onPick={pick} onClose={() => setPicking(false)} />}
          </div>
          <div className={`flex gap-3.5 flex-wrap items-center text-[14px] mt-2 ${t.muted}`}>
            {p ? <StatusLabel status={p.status} /> : current?.status ? <span className="capitalize">{current.status}</span> : null}
            {what && <span className="max-w-[60ch] truncate">{what}</span>}
            {p?.site && <span>{p.site.replace(/^https?:\/\//, '')}</span>}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {p?.site && <Btn href={p.site}>Open the site</Btn>}
          {p && <Btn href={`/app/hq/p/${p.key}`}>Project page</Btn>}
        </div>
      </div>

      {all.error ? (
        <p className={`text-[13.5px] ${t.down}`}>Could not load the books for the strip above the tabs.</p>
      ) : (
        <TileGrid big label="Books" tiles={[
          { label: 'Revenue, all time', value: row ? usd(row.revenue) : '–', sub: mrow ? `${usd(mrow.revenue)} in ${m}` : undefined },
          { label: 'Expenses, all time', value: row ? usd(row.expenses) : '–', sub: mrow ? `${usd(mrow.expenses)} in ${m}` : undefined },
          { label: 'Net, all time', value: row ? usd(row.profit) : '–', tone: row && row.profit < 0 ? 'down' : undefined, sub: mrow ? <><span className={signedClass(t, mrow.profit)}>{signed(mrow.profit)}</span> in {m}</> : undefined },
          { label: 'Cash today', value: row ? usd(row.cashBalance) : '–', sub: row ? `${fmt(row.transactionCount)} entries in the books` : undefined },
        ]} />
      )}

      <nav aria-label="Company pages" className={`hq-noscrollbar flex items-stretch gap-4 mt-5 border-b overflow-x-auto ${t.line}`}>
        {COMPANY_TABS.map((x, i) => (
          <span key={x.href} className="contents">
            {i > 0 && COMPANY_TABS[i - 1].group !== x.group && <span aria-hidden className="w-px flex-none my-3 mx-0.5 bg-[var(--hq-line)]" />}
            <Link href={x.href} aria-current={tab?.href === x.href ? 'page' : undefined}
              className={`whitespace-nowrap -mb-px pt-3 pb-[11px] border-b-2 text-[14.5px] transition-colors ${tab?.href === x.href ? `border-[var(--hq-ink)] font-semibold ${t.text}` : `border-transparent ${t.muted} hover:text-[var(--hq-ink)]`}`}>
              {x.name}
            </Link>
          </span>
        ))}
      </nav>

      <div key={current?.id} className="hq-co-tab pt-5">{children}</div>
    </div>
  );
}
