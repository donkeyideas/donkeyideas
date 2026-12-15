'use client';

// One Growth page. The header (range, four totals, tab row) sits above every
// Growth tab. Web traffic, App Stores and Search are the old pages, unchanged,
// with their own titles hidden (see .hq-co-tab in hq-skin.css). Overview and
// Users are HQ's own and count users the same way Today does.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useHq } from './use-hq';
import { useTone, fmt } from './ui';
import { TileGrid } from './fill';
import { Segmented } from './mode-switch';
import { GROWTH_TABS, growthTabFor } from './nav';
import { useGrowthRange, useGa, useStores, useSearch, totalDownloads, newUsers, type GrowthRange } from './growth-data';

export function GrowthFrame({ children }: { children: React.ReactNode }) {
  const t = useTone();
  const pathname = usePathname() || '';
  const tab = growthTabFor(pathname);
  const [range, setRange] = useGrowthRange();
  const { report } = useHq();
  const ga = useGa(range);
  const stores = useStores(range);
  const search = useSearch(range);

  const users = report ? report.projects.reduce((a, p) => a + (newUsers(p, range) || 0), 0) : null;
  const withUsers = report ? report.projects.filter((p) => newUsers(p, range) != null).length : 0;
  const dl = totalDownloads(stores.data);
  const loading = (q: { isLoading: boolean }) => (q.isLoading ? '…' : '–');
  const days = `${range} days`;

  return (
    <div>
      <div className="flex justify-between items-end gap-5 flex-wrap pb-5">
        <div className="min-w-0">
          <h1 className={`m-0 font-serif italic leading-none tracking-[-0.01em] ${t.text}`} style={{ fontSize: 'clamp(38px, 4vw, 50px)' }}>Growth</h1>
          <p className={`text-[14px] mt-2 ${t.muted}`}>Visitors, users, downloads and search for every project, in one place.</p>
        </div>
        <Segmented<GrowthRange> label="Range" value={range} onChange={setRange}
          options={[{ id: '7', label: '7 days', title: 'The last 7 days' }, { id: '30', label: '30 days', title: 'The last 30 days' }]} />
      </div>

      <TileGrid big label="Growth totals" tiles={[
        { label: `Visitors, ${days}`, value: ga.data?.aggregated ? fmt(ga.data.aggregated.totalUsers) : loading(ga),
          sub: ga.data ? `${ga.data.connectedCompanies} of ${ga.data.totalCompanies} sites with Google Analytics` : ga.isLoading ? undefined : 'Google Analytics did not answer' },
        { label: `New users, ${days}`, value: users == null ? '…' : fmt(users), sub: report ? `${withUsers} products, same count as Today` : undefined },
        { label: `Downloads, ${days}`, value: dl != null ? fmt(dl) : loading(stores), sub: 'App Store and Google Play' },
        { label: `Search clicks, ${days}`, value: search.data?.ok && search.data.overview ? fmt(search.data.overview.totalClicks) : loading(search),
          sub: search.data && !search.data.ok ? 'Search Console did not answer' : 'donkeyideas.com' },
      ]} />

      <nav aria-label="Growth pages" className={`hq-noscrollbar flex items-stretch gap-4 mt-5 border-b overflow-x-auto ${t.line}`}>
        {GROWTH_TABS.map((x, i) => (
          <span key={x.href} className="contents">
            {i > 0 && GROWTH_TABS[i - 1].group !== x.group && <span aria-hidden className="w-px flex-none my-3 mx-0.5 bg-[var(--hq-line)]" />}
            <Link href={x.href} aria-current={tab?.href === x.href ? 'page' : undefined}
              className={`whitespace-nowrap -mb-px pt-3 pb-[11px] border-b-2 text-[14.5px] transition-colors ${tab?.href === x.href ? `border-[var(--hq-ink)] font-semibold ${t.text}` : `border-transparent ${t.muted} hover:text-[var(--hq-ink)]`}`}>
              {x.name}
            </Link>
          </span>
        ))}
      </nav>
      {tab?.note && <p className={`text-[13px] mt-3 ${t.muted}`}>{tab.note}</p>}

      <div className="hq-co-tab pt-5">{children}</div>
    </div>
  );
}
