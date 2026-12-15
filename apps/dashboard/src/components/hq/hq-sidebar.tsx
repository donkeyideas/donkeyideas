'use client';

// Sidebar in HQ mode. Every page of the dashboard, grouped by job:
// Today, Money, Projects, Company (the Active Company's pages), Growth,
// Website & content, Tools. The classic sidebar (components/dashboard/
// sidebar.tsx) is untouched and shows in Classic mode.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useAppStore } from '@/lib/store';
import { useCompanies } from '@/lib/hooks/use-companies';
import { useHq } from './use-hq';
import { Mark } from './ui';
import { openSwitcher } from './project-switcher';
import { TODAY_LINKS, MONEY, LOWER_SECTIONS, COMPANY_GROUPS, COMPANY_LINKS, type NavLink } from './nav';

const GROUPS = [
  { id: 'live', label: 'Live' },
  { id: 'quiet', label: 'Quiet' },
  { id: 'workshop', label: 'In the workshop' },
] as const;

const OPEN_KEY = 'hq-nav-open';

export function HqSidebar({ isOpen = false, onClose }: { isOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname() || '';
  const { theme } = useTheme();
  const { report: hq, rankedOpen } = useHq();
  const { companies: stored, currentCompany, setCurrentCompany, setCompanies } = useAppStore();
  const { data: companiesData } = useCompanies();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try { setOpen(JSON.parse(localStorage.getItem(OPEN_KEY) || '{}')); } catch { /* storage unavailable */ }
  }, []);

  // Same company bookkeeping as the classic sidebar, so company pages work here.
  useEffect(() => {
    if (!companiesData) return;
    setCompanies(companiesData);
    if (companiesData.length > 0 && !currentCompany) setCurrentCompany(companiesData[0]);
  }, [companiesData, setCompanies, setCurrentCompany, currentCompany]);

  useEffect(() => {
    const load = () => fetch('/api/admin/messages/unread-count').then((r) => (r.ok ? r.json() : null)).then((d) => d && setUnread(d.count || 0)).catch(() => {});
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  const companies = Array.isArray(companiesData) ? companiesData : Array.isArray(stored) ? stored : [];
  const has = (links: NavLink[]) => links.some((l) => pathname === l.href);
  const isOpenGroup = (id: string, def: boolean, active: boolean) => active || (open[id] ?? def);
  const toggle = (id: string, cur: boolean) => {
    const next = { ...open, [id]: !cur };
    setOpen(next);
    try { localStorage.setItem(OPEN_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };

  const light = theme === 'light';
  const bgClass = theme === 'dark' ? 'bg-[#0F0F0F]' : light ? 'bg-[#F5F5DC]' : 'bg-slate-900/95';
  const borderClass = light ? 'border-slate-300' : 'border-white/10';
  const textClass = light ? 'text-slate-900' : 'text-white';
  const mutedTextClass = light ? 'text-slate-600' : 'text-white/60';
  const sectionTextClass = light ? 'text-slate-500' : 'text-white/40';
  const activeClasses = light ? 'bg-blue-500/20 text-blue-600 border-l-2 border-blue-600' : 'bg-blue-500/10 text-blue-400 border-l-2 border-blue-500';
  const hoverClasses = light ? 'hover:bg-slate-200 hover:text-slate-900' : 'hover:bg-white/5 hover:text-white';
  const row = (active: boolean) => `flex items-center rounded transition-colors ${active ? activeClasses : `${mutedTextClass} ${hoverClasses}`}`;

  const linkRow = (l: NavLink) => {
    const count = l.badge === 'ranked' ? rankedOpen : l.badge === 'messages' ? unread : 0;
    return (
      <Link key={l.href} href={l.href} onClick={onClose} className={`${row(pathname === l.href)} justify-between px-4 py-1.5 mb-0.5`}>
        <span className="text-sm">{l.name}</span>
        {count > 0 && (l.badge === 'messages'
          ? <span className="px-2 py-0.5 bg-blue-500 text-white text-xs font-medium rounded-full min-w-[20px] text-center">{count > 99 ? '99+' : count}</span>
          : <span className="text-xs tabular-nums">{count}</span>)}
      </Link>
    );
  };

  const Header = ({ id, title, cur, extra }: { id: string; title: string; cur: boolean; extra?: string }) => (
    <button type="button" onClick={() => toggle(id, cur)} aria-expanded={cur} className={`w-full flex items-center justify-between text-xs ${sectionTextClass} uppercase tracking-wider px-4 mb-1.5 mt-1`}>
      <span>{title}{extra ? ` ${extra}` : ''}</span><span aria-hidden className="text-sm leading-none">{cur ? '−' : '+'}</span>
    </button>
  );

  const moneyOpen = isOpenGroup('money', MONEY.defaultOpen, has(MONEY.links));
  const projectsOpen = isOpenGroup('projects', true, pathname.startsWith('/app/hq/p/'));
  const companyOpen = isOpenGroup('company', false, has(COMPANY_LINKS));

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={onClose} />}
      <div className={`w-60 fixed left-0 top-0 h-screen ${bgClass} border-r ${borderClass} p-4 overflow-y-auto z-50 transition-transform duration-300 lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between mb-4">
          <div className={`text-lg font-light tracking-wider ${textClass}`}>
            DONKEY <span className="font-bold">IDEAS</span>
          </div>
          <button onClick={onClose} className={`lg:hidden p-1.5 rounded-lg ${hoverClasses} ${mutedTextClass}`} aria-label="Close sidebar">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <button type="button" onClick={openSwitcher} className={`w-full flex items-center gap-2 px-3 py-2 mb-4 rounded-lg border text-sm ${borderClass} ${mutedTextClass} ${hoverClasses}`}>
          <svg className="w-4 h-4 flex-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" strokeWidth={2} /><path d="M20 20l-3.5-3.5" strokeWidth={2} strokeLinecap="round" /></svg>
          <span className="flex-1 text-left">Jump to anything</span>
          <kbd className="text-[11px] font-semibold opacity-70">Ctrl K</kbd>
        </button>

        <nav aria-label="Today" className="mb-4">{TODAY_LINKS.map(linkRow)}</nav>

        <nav aria-label="Money" className="mb-4">
          <Header id="money" title="Money" cur={moneyOpen} />
          {moneyOpen && MONEY.links.map(linkRow)}
        </nav>

        <nav aria-label="Projects" className="mb-4">
          <Header id="projects" title="Projects" extra={hq ? `(${hq.projects.length})` : ''} cur={projectsOpen} />
          {projectsOpen && (
            <>
              {GROUPS.map((g) => {
                const list = (hq?.projects || []).filter((p) => p.group === g.id);
                if (!list.length) return null;
                return (
                  <div key={g.id} className="mb-1.5">
                    <div className={`text-[11px] px-4 py-1 ${sectionTextClass}`}>{g.label}</div>
                    {list.map((p) => {
                      const href = `/app/hq/p/${p.key}`;
                      return (
                        <Link key={p.key} href={href} onClick={onClose} title={p.line} className={`${row(pathname === href)} gap-2.5 px-4 py-1.5`}>
                          <Mark kind={p.status} />
                          <span className="text-sm truncate">{p.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                );
              })}
              {!hq && <div className={`text-xs px-4 py-1 ${sectionTextClass}`}>Loading…</div>}
            </>
          )}
        </nav>

        <nav aria-label="Company" className="mb-4">
          <Header id="company" title="Company" cur={companyOpen} />
          {companyOpen && (
            <>
              <div className="px-4 mb-2">
                <select
                  aria-label="Active company"
                  value={currentCompany?.id || ''}
                  onChange={(e) => setCurrentCompany(companies.find((c: any) => c.id === e.target.value) || null)}
                  className={`w-full p-2 border rounded text-sm font-semibold ${light ? 'bg-white border-slate-300 text-slate-900 [&>option]:bg-white [&>option]:text-slate-900' : 'bg-black/30 border-white/20 text-white [&>option]:bg-[#0F0F0F] [&>option]:text-white'}`}
                >
                  {companies.length === 0 ? <option value="">No companies</option> : companies.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              {currentCompany && COMPANY_GROUPS.map((g) => (
                <div key={g.title} className="mb-1.5">
                  <div className={`text-[11px] px-4 py-1 ${sectionTextClass}`}>{g.title}</div>
                  {g.links.map(linkRow)}
                </div>
              ))}
            </>
          )}
        </nav>

        {LOWER_SECTIONS.map((s) => {
          const cur = isOpenGroup(s.id, s.defaultOpen, has(s.links));
          const badge = s.links.some((l) => l.badge === 'messages') && unread > 0 && !cur ? `(${unread})` : '';
          return (
            <nav key={s.id} aria-label={s.title} className="mb-4">
              <Header id={s.id} title={s.title} extra={badge} cur={cur} />
              {cur && s.links.map(linkRow)}
            </nav>
          );
        })}

        <div className={`mt-6 pt-4 border-t ${borderClass}`}>
          <button
            onClick={async () => {
              try {
                await fetch('/api/auth/logout', { method: 'POST' });
                window.location.href = '/login';
              } catch (error) {
                console.error('Logout failed:', error);
              }
            }}
            className={`flex items-center gap-2 px-4 py-3 rounded transition-colors w-full ${light ? 'text-red-600 hover:bg-red-50' : 'text-red-400 hover:bg-red-500/10'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span className="text-sm font-medium">Logout</span>
          </button>
        </div>
      </div>
    </>
  );
}
