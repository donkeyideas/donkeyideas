'use client';

// HQ sidebar, in the mock's style. Project Board first, then Today, then every
// dashboard page grouped by job. Scrolls without a visible scrollbar.
// The classic sidebar (components/dashboard/sidebar.tsx) is untouched.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { useCompanies } from '@/lib/hooks/use-companies';
import { useHq } from './use-hq';
import { Mark } from './ui';
import { openSwitcher } from './project-switcher';
import { BOARD_LINK, TODAY_LINKS, MONEY, LOWER_SECTIONS, COMPANY_GROUPS, COMPANY_LINKS, type NavLink } from './nav';

const GROUPS = [
  { id: 'live', label: 'Live' },
  { id: 'quiet', label: 'Quiet' },
  { id: 'workshop', label: 'In the workshop' },
] as const;

const OPEN_KEY = 'hq-nav-open';

export function HqSidebar({ isOpen = false, onClose }: { isOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname() || '';
  const { report: hq, rankedOpen, credit } = useHq();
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

  const companies: any[] = Array.isArray(companiesData) ? companiesData : Array.isArray(stored) ? stored : [];
  const has = (links: NavLink[]) => links.some((l) => pathname === l.href);
  const groupOpen = (id: string, def: boolean, active: boolean) => active || (open[id] ?? def);
  const toggle = (id: string, cur: boolean) => {
    const next = { ...open, [id]: !cur };
    setOpen(next);
    try { localStorage.setItem(OPEN_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };

  const item = (active: boolean) =>
    `flex items-center gap-2.5 px-2.5 py-[5px] rounded-[9px] text-[14px] transition-colors ${
      active
        ? 'bg-[var(--hq-card)] text-[var(--hq-ink)] font-semibold shadow-[0_1px_2px_rgba(42,32,25,.12),0_6px_14px_-10px_rgba(42,32,25,.4)]'
        : 'text-[var(--hq-ink)] opacity-[.86] hover:opacity-100 hover:bg-[color-mix(in_srgb,var(--hq-card)_55%,transparent)]'
    }`;

  const linkRow = (l: NavLink) => {
    const count = l.badge === 'ranked' ? rankedOpen : l.badge === 'messages' ? unread : 0;
    return (
      <Link key={l.href} href={l.href} onClick={onClose} className={`${item(pathname === l.href)} justify-between`}>
        <span className="truncate">{l.name}</span>
        {count > 0 && <span className={`text-[12px] tabular-nums ${l.badge === 'messages' ? 'px-1.5 rounded-full bg-[var(--hq-terra)] text-[var(--hq-on-color)] font-semibold' : 'text-[var(--hq-muted)]'}`}>{count > 99 ? '99+' : count}</span>}
      </Link>
    );
  };

  const Header = ({ id, title, cur, extra }: { id: string; title: string; cur: boolean; extra?: string }) => (
    <button type="button" onClick={() => toggle(id, cur)} aria-expanded={cur}
      className="w-full flex items-center justify-between px-2.5 pt-3 pb-1 text-[12.5px] text-[var(--hq-muted)] hover:text-[var(--hq-ink)]">
      <span>{title}{extra ? ` ${extra}` : ''}</span>
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className={`transition-transform ${cur ? 'rotate-90' : ''}`}><path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );

  const moneyOpen = groupOpen('money', MONEY.defaultOpen, has(MONEY.links));
  const projectsOpen = groupOpen('projects', true, pathname.startsWith('/app/hq/p/'));
  const companyOpen = groupOpen('company', false, has(COMPANY_LINKS));
  const pctUsed = credit && credit.budget > 0 ? Math.min(100, (credit.spent / credit.budget) * 100) : 0;

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-[var(--hq-backdrop)] z-40 lg:hidden" onClick={onClose} />}
      <aside
        className={`hq-noscrollbar w-64 fixed left-0 top-0 h-screen overflow-y-auto z-50 px-4 pt-5 pb-4 border-r border-[var(--hq-line)] transition-transform duration-300 lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'} bg-[var(--hq-bg-solid)] lg:bg-transparent`}
        aria-label="HQ navigation"
      >
        <div className="flex items-center justify-between px-1.5 mb-4">
          <Link href="/app/today" onClick={onClose} className="flex items-baseline gap-2 text-[var(--hq-ink)]">
            <span className="font-serif italic text-[27px] leading-none tracking-tight">Donkey Ideas</span>
            <span className="text-[11.5px] font-semibold tracking-wide">HQ</span>
          </Link>
          <button onClick={onClose} className="lg:hidden p-1.5 rounded-lg text-[var(--hq-muted)] hover:bg-[var(--hq-well)]" aria-label="Close sidebar">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <button type="button" onClick={openSwitcher}
          className="w-full flex items-center gap-2 px-3 py-2 mb-4 rounded-[10px] border border-[var(--hq-line)] bg-[color-mix(in_srgb,var(--hq-card)_60%,transparent)] text-[13.5px] text-[var(--hq-muted)] hover:text-[var(--hq-ink)]">
          <svg className="w-4 h-4 flex-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" strokeWidth={2} /><path d="M20 20l-3.5-3.5" strokeWidth={2} strokeLinecap="round" /></svg>
          <span className="flex-1 text-left">Jump to anything</span>
          <kbd className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md border border-[var(--hq-line)] bg-[var(--hq-card)] text-[var(--hq-ink)]">Ctrl K</kbd>
        </button>

        <nav aria-label="Main" className="grid gap-0.5">
          <Link href={BOARD_LINK.href} onClick={onClose} className={item(pathname === BOARD_LINK.href)}>
            <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden className="flex-none opacity-80"><rect x="1.5" y="2" width="3.6" height="11" rx="1.2" fill="currentColor" /><rect x="6.2" y="2" width="3.6" height="7.5" rx="1.2" fill="currentColor" /><rect x="10.9" y="2" width="3.6" height="9.5" rx="1.2" fill="currentColor" /></svg>
            <span>{BOARD_LINK.name}</span>
          </Link>
          {TODAY_LINKS.map(linkRow)}
        </nav>

        <nav aria-label="Money" className="mt-1 grid gap-0.5">
          <Header id="money" title="Money" cur={moneyOpen} />
          {moneyOpen && MONEY.links.map(linkRow)}
        </nav>

        <nav aria-label="Projects" className="mt-1">
          <Header id="projects" title="Projects" extra={hq ? `${hq.projects.length}` : ''} cur={projectsOpen} />
          {projectsOpen && (
            <>
              {GROUPS.map((g) => {
                const list = (hq?.projects || []).filter((p) => p.group === g.id);
                if (!list.length) return null;
                return (
                  <div key={g.id} className="mb-1">
                    <div className="px-2.5 pt-1.5 pb-0.5 text-[11.5px] text-[var(--hq-faint)]">{g.label}</div>
                    <div className="grid gap-0.5">
                      {list.map((p) => {
                        const href = `/app/hq/p/${p.key}`;
                        return (
                          <Link key={p.key} href={href} onClick={onClose} title={p.line} className={item(pathname === href)}>
                            <Mark kind={p.status} /><span className="truncate">{p.name}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {!hq && <div className="px-2.5 py-1 text-[12.5px] text-[var(--hq-faint)]">Loading…</div>}
            </>
          )}
        </nav>

        <nav aria-label="Company" className="mt-1">
          <Header id="company" title="Company" cur={companyOpen} />
          {companyOpen && (
            <>
              <div className="px-1 mb-1.5">
                <select
                  aria-label="Active company"
                  value={currentCompany?.id || ''}
                  onChange={(e) => setCurrentCompany(companies.find((c) => c.id === e.target.value) || null)}
                  className="w-full px-2.5 py-1.5 rounded-[9px] border border-[var(--hq-line-strong)] bg-[var(--hq-card)] text-[var(--hq-ink)] text-[13.5px] font-semibold [&>option]:bg-[var(--hq-card)]"
                >
                  {companies.length === 0 ? <option value="">No companies</option> : companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              {currentCompany && COMPANY_GROUPS.map((g) => (
                <div key={g.title} className="mb-1">
                  <div className="px-2.5 pt-1.5 pb-0.5 text-[11.5px] text-[var(--hq-faint)]">{g.title}</div>
                  <div className="grid gap-0.5">{g.links.map(linkRow)}</div>
                </div>
              ))}
            </>
          )}
        </nav>

        {LOWER_SECTIONS.map((s) => {
          const cur = groupOpen(s.id, s.defaultOpen, has(s.links));
          const badge = s.links.some((l) => l.badge === 'messages') && unread > 0 && !cur ? `(${unread})` : '';
          return (
            <nav key={s.id} aria-label={s.title} className="mt-1 grid gap-0.5">
              <Header id={s.id} title={s.title} extra={badge} cur={cur} />
              {cur && s.links.map(linkRow)}
            </nav>
          );
        })}

        <div className="mt-6 pt-4 border-t border-[var(--hq-line)] px-1">
          {credit && (
            <div className="mb-3 px-1.5">
              <div className="text-[12.5px] text-[var(--hq-muted)]">API credit: <b className="text-[var(--hq-ink)]">${credit.spent.toFixed(2)}</b> of ${credit.budget}</div>
              <div className="h-1.5 mt-1.5 rounded-full bg-[var(--hq-blue-wash)] overflow-hidden"><div className="h-full rounded-full bg-[var(--hq-blue)]" style={{ width: `${pctUsed}%` }} /></div>
            </div>
          )}
          <button
            onClick={async () => {
              try {
                await fetch('/api/auth/logout', { method: 'POST' });
                window.location.href = '/login';
              } catch (error) {
                console.error('Logout failed:', error);
              }
            }}
            className="flex items-center gap-2 px-2.5 py-2 rounded-[9px] w-full text-[13.5px] text-[var(--hq-terra-ink)] hover:bg-[var(--hq-terra-wash)]"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            Log out
          </button>
        </div>
      </aside>
    </>
  );
}
