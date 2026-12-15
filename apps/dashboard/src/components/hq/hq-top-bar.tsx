'use client';

// HQ's top bar: page name on the left, the Classic / HQ switch and HQ's own
// Light / Dark switch on the right. Shown only in HQ mode.
import { usePathname } from 'next/navigation';
import { HqModeSwitch, Segmented, setHqTheme, useHqTheme, type HqTheme } from './mode-switch';
import { allPages, isCompanyPath, isGrowthPath } from './nav';
import { useAppStore } from '@/lib/store';
import { useHq } from './use-hq';

const PAGES = allPages();

export function HqTopBar({ onMenuToggle }: { onMenuToggle?: () => void }) {
  const pathname = usePathname() || '';
  const theme = useHqTheme();
  const { report } = useHq();
  const project = pathname.startsWith('/app/hq/p/') ? report?.projects.find((p) => p.key === pathname.split('/').pop())?.name : null;
  const { currentCompany } = useAppStore();
  const title = project || (isCompanyPath(pathname) ? currentCompany?.name || 'Companies' : isGrowthPath(pathname) ? 'Growth' : PAGES.find((p) => p.href === pathname)?.name) || (pathname === '/app/hq/engine' ? 'Engine room' : '');

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 px-3 sm:px-5 lg:px-8 py-3 border-b border-[var(--hq-line)] bg-[color-mix(in_srgb,var(--hq-bg-solid)_82%,transparent)] backdrop-blur-md">
      <div className="flex items-center gap-2 min-w-0">
        <button onClick={onMenuToggle} className="lg:hidden p-1.5 -ml-1 rounded-lg text-[var(--hq-ink)] hover:bg-[var(--hq-well)]" aria-label="Open menu">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <span className="text-[14px] font-semibold text-[var(--hq-ink)] truncate">{title}</span>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <HqModeSwitch />
        <Segmented<HqTheme> label="HQ theme" value={theme} onChange={setHqTheme}
          options={[{ id: 'light', label: 'Light', title: 'Sandstone' }, { id: 'dark', label: 'Dark', title: 'Warm dark' }]} />
      </div>
    </header>
  );
}
