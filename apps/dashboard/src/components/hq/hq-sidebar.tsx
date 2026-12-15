'use client';

// Sidebar shown only in HQ mode (/app/today and /app/hq/*). The classic
// sidebar (components/dashboard/sidebar.tsx) is untouched and shows everywhere
// else. The Classic / HQ switch in the top bar moves between the two.
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useHq } from './use-hq';
import { Mark } from './ui';
import { openSwitcher } from './project-switcher';

const screens = [
  { name: 'Today', href: '/app/today' },
  { name: 'Briefing', href: '/app/hq/briefing', count: true },
  { name: 'Ask the agent', href: '/app/hq/ask' },
  { name: 'Engine room', href: '/app/hq/engine' },
];

const GROUPS = [
  { id: 'live', label: 'Live' },
  { id: 'quiet', label: 'Quiet' },
  { id: 'workshop', label: 'In the workshop' },
] as const;

export function HqSidebar({ isOpen = false, onClose }: { isOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname();
  const { theme } = useTheme();
  const { report: hq, rankedOpen } = useHq();

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  const light = theme === 'light';
  const bgClass = theme === 'dark' ? 'bg-[#0F0F0F]' : light ? 'bg-[#F5F5DC]' : 'bg-slate-900/95';
  const borderClass = light ? 'border-slate-300' : 'border-white/10';
  const textClass = light ? 'text-slate-900' : 'text-white';
  const mutedTextClass = light ? 'text-slate-600' : 'text-white/60';
  const sectionTextClass = light ? 'text-slate-500' : 'text-white/40';
  const activeClasses = light ? 'bg-blue-500/20 text-blue-600 border-l-2 border-blue-600' : 'bg-blue-500/10 text-blue-400 border-l-2 border-blue-500';
  const hoverClasses = light ? 'hover:bg-slate-200 hover:text-slate-900' : 'hover:bg-white/5 hover:text-white';
  const row = (active: boolean) => `flex items-center rounded transition-colors ${active ? activeClasses : `${mutedTextClass} ${hoverClasses}`}`;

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

        <button
          type="button"
          onClick={openSwitcher}
          className={`w-full flex items-center gap-2 px-3 py-2 mb-4 rounded-lg border text-sm ${borderClass} ${mutedTextClass} ${hoverClasses}`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" strokeWidth={2} /><path d="M20 20l-3.5-3.5" strokeWidth={2} strokeLinecap="round" /></svg>
          <span className="flex-1 text-left">Jump to a project</span>
          <kbd className="text-[11px] font-semibold opacity-70">Ctrl K</kbd>
        </button>

        <nav className="mb-5" aria-label="HQ">
          {screens.map((s) => (
            <Link key={s.href} href={s.href} onClick={onClose} className={`${row(pathname === s.href)} justify-between px-4 py-2 mb-0.5`}>
              <span className="text-sm">{s.name}</span>
              {s.count && rankedOpen > 0 && <span className="text-xs tabular-nums">{rankedOpen}</span>}
            </Link>
          ))}
        </nav>

        <div className={`text-xs ${sectionTextClass} uppercase tracking-wider px-4 mb-2`}>
          Projects{hq ? ` (${hq.projects.length})` : ''}
        </div>
        <nav aria-label="Projects">
          {GROUPS.map((g) => {
            const list = (hq?.projects || []).filter((p) => p.group === g.id);
            if (!list.length) return null;
            return (
              <div key={g.id} className="mb-2">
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
        </nav>

        <div className={`mt-8 pt-4 border-t ${borderClass}`}>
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
