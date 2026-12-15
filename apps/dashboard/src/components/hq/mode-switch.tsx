'use client';

// The Classic / HQ switch in the top bar. Classic is the dashboard as it was
// before HQ (finances, content, settings); HQ is the new daily briefing.
// Each side remembers the last page you were on, so switching back lands you
// where you left off.
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';

export const isHqPath = (p: string) => p === '/app/today' || p.startsWith('/app/hq');

const LAST = { classic: 'di-last-classic-page', hq: 'di-last-hq-page' } as const;
const DEFAULT = { classic: '/app/dashboard', hq: '/app/today' } as const;

function read(key: string) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

export function ModeSwitch() {
  const pathname = usePathname() || '';
  const router = useRouter();
  const { theme } = useTheme();
  const mode = isHqPath(pathname) ? 'hq' : 'classic';

  useEffect(() => {
    if (!pathname.startsWith('/app')) return;
    try { sessionStorage.setItem(LAST[mode], pathname); } catch { /* storage unavailable */ }
  }, [pathname, mode]);

  const go = (to: 'classic' | 'hq') => {
    if (to === mode) return;
    const last = read(LAST[to]);
    router.push(last && (to === 'hq') === isHqPath(last) ? last : DEFAULT[to]);
  };

  const light = theme === 'light';
  const opts = [
    { id: 'classic' as const, label: 'Classic', title: 'Your dashboard: finances, projects, content' },
    { id: 'hq' as const, label: 'HQ', title: 'The new daily briefing across all projects' },
  ];

  return (
    <div role="group" aria-label="Dashboard view" className={`flex items-center gap-1 rounded-lg p-1 ${light ? 'bg-slate-200/50' : 'bg-black/10 dark:bg-white/5'}`}>
      {opts.map((o) => {
        const on = mode === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            title={o.title}
            onClick={() => go(o.id)}
            className={`px-2 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
              on
                ? light ? 'bg-white shadow-sm text-slate-900' : 'bg-white/10 text-white'
                : light ? 'text-slate-600 hover:bg-white/50' : 'text-white/60 hover:bg-white/5'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
