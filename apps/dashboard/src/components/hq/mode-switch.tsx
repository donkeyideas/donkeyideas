'use client';

// The Classic / HQ switch in the top bar.
// Classic: the dashboard exactly as it was. HQ: the same pages inside the HQ
// sidebar, plus Today, Money and the project pages. The choice is remembered
// on this browser; HQ-only pages always open in HQ. Each side also remembers
// its last page, so switching back lands where you left off.
import { useEffect, useSyncExternalStore } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';

export type ViewMode = 'classic' | 'hq';
export const isHqPath = (p: string) => p === '/app/today' || p.startsWith('/app/hq');

const MODE_KEY = 'di-view-mode';
const LAST = { classic: 'di-last-classic-page', hq: 'di-last-hq-page' } as const;
const HOME = { classic: '/app/dashboard', hq: '/app/today' } as const;

const listeners = new Set<() => void>();
function readMode(): ViewMode {
  try { return localStorage.getItem(MODE_KEY) === 'hq' ? 'hq' : 'classic'; } catch { return 'classic'; }
}
export function setViewMode(m: ViewMode) {
  try { localStorage.setItem(MODE_KEY, m); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => { if (e.key === MODE_KEY) l(); };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(l); window.removeEventListener('storage', onStorage); };
}

/** Current mode for this page. Used by the app layout to pick the sidebar. */
export function useViewMode(): ViewMode {
  const pathname = usePathname() || '';
  const stored = useSyncExternalStore(subscribe, readMode, () => 'classic' as ViewMode);
  const mode: ViewMode = isHqPath(pathname) ? 'hq' : stored;
  useEffect(() => {
    if (isHqPath(pathname) && readMode() !== 'hq') setViewMode('hq');
  }, [pathname]);
  useEffect(() => {
    if (!pathname.startsWith('/app')) return;
    try { sessionStorage.setItem(LAST[mode], pathname); } catch { /* storage unavailable */ }
  }, [pathname, mode]);
  return mode;
}

// HQ's own Light / Dark switch (the mock's sandstone, or its warm dark take).
// Separate from the classic Dark / Light / Blue setting.
export type HqTheme = 'light' | 'dark';
const HQ_THEME_KEY = 'hq-theme';
const themeListeners = new Set<() => void>();
function readHqTheme(): HqTheme {
  try { return localStorage.getItem(HQ_THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
}
export function setHqTheme(t: HqTheme) {
  try { localStorage.setItem(HQ_THEME_KEY, t); } catch { /* storage unavailable */ }
  themeListeners.forEach((l) => l());
}
function subscribeTheme(l: () => void) {
  themeListeners.add(l);
  const onStorage = (e: StorageEvent) => { if (e.key === HQ_THEME_KEY) l(); };
  window.addEventListener('storage', onStorage);
  return () => { themeListeners.delete(l); window.removeEventListener('storage', onStorage); };
}
export function useHqTheme(): HqTheme {
  return useSyncExternalStore(subscribeTheme, readHqTheme, () => 'light' as HqTheme);
}

/** Segmented control in the mock's style (HQ top bar). */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string; title?: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-0.5 rounded-full p-[3px] bg-[var(--hq-well)] border border-[var(--hq-line)]">
      {options.map((o) => {
        const on = value === o.id;
        return (
          <button key={o.id} type="button" aria-pressed={on} title={o.title} onClick={() => onChange(o.id)}
            className={`px-3 py-1 rounded-full text-[12.5px] font-semibold transition-colors ${on ? 'bg-[var(--hq-card)] text-[var(--hq-ink)] shadow-[0_1px_2px_rgba(42,32,25,.18)]' : 'text-[var(--hq-muted)] hover:text-[var(--hq-ink)]'}`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Classic / HQ in HQ's own style, for the HQ top bar. */
export function HqModeSwitch() {
  const router = useRouter();
  const mode = useViewMode();
  return (
    <Segmented<ViewMode> label="Dashboard view" value={mode}
      options={[{ id: 'classic', label: 'Classic', title: 'Your dashboard as it was' }, { id: 'hq', label: 'HQ', title: 'Today, Money and every project, organized' }]}
      onChange={(to) => goMode(router, mode, to)} />
  );
}

function goMode(router: ReturnType<typeof useRouter>, mode: ViewMode, to: ViewMode) {
  if (to === mode) return;
  setViewMode(to);
  let last: string | null = null;
  try { last = sessionStorage.getItem(LAST[to]); } catch { /* storage unavailable */ }
  const ok = last && (to === 'hq' || !isHqPath(last));
  router.push(ok ? last! : HOME[to]);
}

export function ModeSwitch() {
  const router = useRouter();
  const { theme } = useTheme();
  const mode = useViewMode();

  const go = (to: ViewMode) => goMode(router, mode, to);

  const light = theme === 'light';
  const opts = [
    { id: 'classic' as const, label: 'Classic', title: 'Your dashboard as it was' },
    { id: 'hq' as const, label: 'HQ', title: 'Today, Money and every project, organized' },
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
