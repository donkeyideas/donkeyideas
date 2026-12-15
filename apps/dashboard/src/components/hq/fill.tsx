'use client';

// Number tiles that leave no holes. A strip's last tile stretches across
// whatever is left of its row, and TileCard drops numbers into the empty
// slot of a card grid. Everything here reads the HQ palette variables.
import type { HqKpi, HqProject, HqReport } from '@/lib/hq/types';
import { useTone, fmt, usd, pct, ago, Delta } from './ui';

export interface Tile {
  label: string;
  value: string;
  sub?: React.ReactNode;
  tone?: HqKpi['tone'];
}

// Static class names so Tailwind keeps them.
const LG_COLS: Record<number, string> = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' };
const LG_SPAN: Record<number, string> = { 1: 'lg:col-span-1', 2: 'lg:col-span-2', 3: 'lg:col-span-3', 4: 'lg:col-span-4', 5: 'lg:col-span-5' };
export const SLOT_SPAN = LG_SPAN;

function toneClass(t: ReturnType<typeof useTone>, tone?: Tile['tone']) {
  return tone === 'down' ? t.down : tone === 'up' ? t.up : tone === 'warn' ? t.warn : t.text;
}

/** How wide the last cell must be so a row of `cols` has no hole. */
export function lastSpan(n: number, cols: number) {
  const rem = n % cols;
  return rem ? cols - rem + 1 : 1;
}

function TileCell({ k, big, className = '' }: { k: Tile; big?: boolean; className?: string }) {
  const t = useTone();
  return (
    <div className={`px-5 py-4 bg-[var(--hq-card)] ${className}`}>
      <div className={`text-[13px] ${t.muted}`}>{k.label}</div>
      <div className={`${big ? 'text-[26px]' : 'text-[22px]'} font-semibold leading-tight mt-1 tabular-nums ${toneClass(t, k.tone)}`}>{k.value}</div>
      {k.sub && <div className={`text-[12.5px] mt-1 ${t.muted}`}>{k.sub}</div>}
    </div>
  );
}

/** A full-width strip of tiles, `cols` to a row on wide screens and 2 on phones. */
export function TileGrid({ tiles: given, cols = 4, big, fit, label, className = '' }: { tiles: Tile[]; cols?: number; big?: boolean; fit?: boolean; label?: string; className?: string }) {
  let tiles = given;
  let c = Math.min(cols, tiles.length);
  // fit: pick a column count that leaves full rows, else drop a lone last tile.
  if (fit && tiles.length > cols) {
    const exact = [cols, cols + 1, cols - 1].find((x) => x >= 2 && x <= 5 && tiles.length % x === 0);
    if (exact) c = exact;
    else if (tiles.length % cols === 1) tiles = tiles.slice(0, -1);
  }
  if (!tiles.length) return null;
  const n = tiles.length;
  const lg = lastSpan(n, c);
  const sm = n % 2 ? 2 : 1;
  return (
    <section aria-label={label} className={`grid ${n === 1 ? 'grid-cols-1' : 'grid-cols-2'} ${LG_COLS[c]} gap-px overflow-hidden border rounded-2xl bg-[var(--hq-line)] border-[var(--hq-line)] shadow-[var(--hq-shadow)] ${className}`}>
      {tiles.map((k, i) => (
        <TileCell key={k.label + i} k={k} big={big} className={i === n - 1 ? `${sm === 2 ? 'col-span-2' : ''} ${LG_SPAN[lg]}` : ''} />
      ))}
    </section>
  );
}

/** A card of tiles for an empty grid slot. Shows only whole rows. */
export function TileCard({ title, sub, tiles, cols = 2, className = '' }: { title: string; sub?: string; tiles: Tile[]; cols?: number; className?: string }) {
  const t = useTone();
  if (!tiles.length) return null;
  const n = tiles.length;
  const c = Math.min(cols, n);
  const lg = lastSpan(n, c);
  return (
    <section className={`border rounded-2xl flex flex-col ${t.card} ${className}`}>
      <div className="px-5 pt-4">
        <h2 className={`text-[15px] font-semibold ${t.text}`}>{title}</h2>
        {sub && <p className={`text-[13px] mt-0.5 ${t.muted}`}>{sub}</p>}
      </div>
      <div className={`grid grid-cols-2 ${LG_COLS[c]} gap-px mt-3 flex-1 border-t bg-[var(--hq-line)] ${t.line} rounded-b-2xl overflow-hidden`}>
        {tiles.map((k, i) => <TileCell key={k.label + i} k={k} className={`${i === n - 1 && n % 2 ? 'col-span-2' : ''} ${i === n - 1 ? LG_SPAN[lg] : ''} flex flex-col justify-center`} />)}
      </div>
    </section>
  );
}

const dayName = (endsOn: string | null, back: number) => {
  if (!endsOn) return null;
  const d = new Date(endsOn + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - back);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
};

/** Numbers worked out from the 30-day series, for any project that has one. */
export function seriesTiles(p: HqProject): Tile[] {
  const s = p.series;
  if (!s || !s.length) return [];
  const total = s.reduce((a, b) => a + b, 0);
  if (!total) return [];
  const unit = p.unit.toLowerCase();
  const max = Math.max(...s);
  const at = s.lastIndexOf(max);
  const avg = total / s.length;
  const days = s.filter((v) => v > 0).length;
  const week = p.new7 != null ? p.new7 / 7 : null;
  const one = (v: number) => (v < 10 ? v.toFixed(1) : fmt(Math.round(v)));
  return [
    { label: `Best day, ${s.length} days`, value: fmt(max), sub: dayName(p.seriesEndsOn, s.length - 1 - at) || undefined },
    { label: 'Average a day', value: one(avg), sub: week != null ? `${one(week)} a day this week` : `Over ${s.length} days` },
    { label: `Days with ${unit}`, value: `${days} of ${s.length}`, sub: days === s.length ? 'Not one empty day' : `${s.length - days} with none` },
    { label: `${p.unit}, ${s.length} days`, value: fmt(total) },
  ];
}

/** Every number a project page can show, best first. The first four go in the top strip. */
export function projectTiles(p: HqProject): Tile[] {
  const ws = p.stage === 'workshop';
  const commits: Tile = { label: 'Commits, 14 days', value: p.repo ? fmt(p.commits14d) : 'Not in git', sub: p.lastCommit ? `Last ${ago(p.lastCommit).toLowerCase()}` : undefined };
  const revenue: Tile = { label: 'Revenue, 30 days', value: p.revenue30d == null ? '–' : usd(p.revenue30d, p.revenue30d < 100), sub: p.paying != null ? `${fmt(p.paying)} paying` : undefined };
  const base: Tile[] = [
    { label: `${p.unit}, 7 days`, value: fmt(p.new7), sub: p.delta != null ? <><Delta v={p.delta} /> on the week before</> : p.prev7 != null ? `${fmt(p.prev7)} the week before` : undefined },
    { label: 'Active yesterday', value: fmt(p.active), sub: p.mau != null ? `${fmt(p.mau)} in 28 days` : undefined },
    ws ? commits : revenue,
  ];
  if (p.retention) base.push({ label: p.retention.label, value: pct(p.retention.value), sub: p.retention.target != null ? `Target ${pct(p.retention.target)}` : undefined, tone: p.retention.target != null && p.retention.value < p.retention.target ? 'down' : undefined });
  else if (!ws) base.push(commits);

  const extra: Tile[] = [...(p.more || [])];
  if (ws && p.revenue30d != null && p.revenue30d > 0) extra.push(revenue);
  if (ws && p.paying != null && p.paying > 0) extra.push({ label: 'Paying', value: fmt(p.paying) });
  if (!ws && p.retention) extra.push(commits);
  extra.push(...seriesTiles(p));
  for (const [k, v] of p.facts) extra.push({ label: k, value: /T\d\d:/.test(v) ? ago(v) : v });

  const has = (k: Tile) => k.value !== '–';
  const all = [...base.filter(has), ...extra];
  const seen = new Set<string>();
  const out = all.filter((k) => (seen.has(k.label) ? false : (seen.add(k.label), true)));
  // A project with nothing measured still gets its honest dashes.
  return out.length >= 2 ? out : base;
}

/** Portfolio numbers the Today page doesn't already show in its strip. */
export function portfolioTiles(report: HqReport): Tile[] {
  const ps = report.projects;
  const sum = (f: (p: HqProject) => number | null | undefined) => ps.reduce((a, p) => a + (f(p) || 0), 0);
  const out: Tile[] = [];
  const total30 = sum((p) => (p.series ? p.series.reduce((a, b) => a + b, 0) : 0));
  if (total30) out.push({ label: 'New users, 30 days', value: fmt(total30), sub: `About ${fmt(Math.round(total30 / 30))} a day` });
  const mau = sum((p) => p.mau);
  if (mau) out.push({ label: 'Active in 28 days', value: fmt(mau), sub: 'Every project added up' });
  const paying = sum((p) => p.paying);
  out.push({ label: 'Paying customers', value: fmt(paying), sub: ps.filter((p) => (p.paying || 0) > 0).map((p) => p.name).slice(0, 3).join(', ') || 'None yet' });
  const movers = ps.filter((p) => p.delta != null).sort((a, b) => b.delta! - a.delta!);
  if (movers[0] && movers[0].delta! > 0) out.push({ label: 'Biggest gain this week', value: movers[0].name, sub: <><Delta v={movers[0].delta} /> {movers[0].unit.toLowerCase()}</> });
  const last = movers[movers.length - 1];
  if (last && last.delta! < 0) out.push({ label: 'Biggest drop this week', value: last.name, sub: <><Delta v={last.delta} /> {last.unit.toLowerCase()}</> });
  const commits = sum((p) => p.commits14d);
  const busiest = ps.filter((p) => (p.commits14d || 0) > 0).sort((a, b) => (b.commits14d || 0) - (a.commits14d || 0))[0];
  out.push({ label: 'Commits, 14 days', value: fmt(commits), sub: busiest ? `Most on ${busiest.name}` : 'None in git' });
  const by = (tone: string) => report.items.filter((i) => i.tone === tone).length;
  out.push({ label: 'Open flags', value: fmt(by('broken') + by('warning')), sub: `${by('broken')} broken, ${by('warning')} warnings, ${by('good')} good`, tone: by('broken') ? 'down' : undefined });
  out.push({ label: 'Live projects', value: `${ps.filter((p) => p.group === 'live').length} of ${ps.length}`, sub: `${ps.filter((p) => p.group === 'workshop').length} in the workshop` });
  return out;
}
